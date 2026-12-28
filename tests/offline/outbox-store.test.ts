import { createLocalDatabase, type SqlExecutor } from '@/modules/database';

import { openNodeSqlite } from '@tests/support/node-sqlite';

import { syncLocalModule } from '@/modules/offline/sync-local-module';
import { createOutboxStore } from '@/modules/offline/outbox-store';

const ENTITY = 'ticket';
const A = 'a0000000-0000-4000-8000-000000000001';
const B = 'b0000000-0000-4000-8000-000000000002';

async function setup() {
  let id = 0;
  const db: SqlExecutor = await createLocalDatabase({
    connect: () => Promise.resolve(openNodeSqlite()),
    modules: [syncLocalModule],
    now: () => 0,
  }).open();
  const outbox = createOutboxStore({
    newId: () => `op-${String(++id)}`,
    now: () => 1_000,
    rules: { [ENTITY]: { createKeys: new Set(['title']) } },
  });
  return { db, outbox };
}

describe('OutboxStore', () => {
  it('grava a operação com payload compacto e a ordem de chegada', async () => {
    const { db, outbox } = await setup();

    await outbox.enqueue(db, {
      entity: ENTITY,
      entityId: A,
      kind: 'create',
      payload: { title: 'a', note: undefined },
      baseVersion: null,
    });
    await outbox.enqueue(db, {
      entity: ENTITY,
      entityId: B,
      kind: 'update',
      payload: { title: 'b' },
      baseVersion: 4,
      notBefore: 9_000,
    });

    expect(await outbox.list(db)).toEqual([
      expect.objectContaining({
        opId: 'op-1',
        entityId: A,
        kind: 'create',
        payload: { title: 'a' },
        status: 'pending',
        nextAttemptAt: 0,
        createdAt: 1_000,
      }),
      expect.objectContaining({ opId: 'op-2', baseVersion: 4, nextAttemptAt: 9_000 }),
    ]);
  });

  it('funde com a última operação pendente da mesma entidade', async () => {
    const { db, outbox } = await setup();
    const base = { entity: ENTITY, entityId: A, baseVersion: 2 } as const;

    await outbox.enqueue(db, { ...base, kind: 'update', payload: { title: 'a' } });
    await outbox.enqueue(db, { ...base, kind: 'update', payload: { status: 'resolved' } });

    const operations = await outbox.list(db);
    expect(operations).toHaveLength(1);
    expect(operations[0]).toMatchObject({
      opId: 'op-1',
      payload: { title: 'a', status: 'resolved' },
    });
  });

  it('create seguido de delete some da fila', async () => {
    const { db, outbox } = await setup();

    await outbox.enqueue(db, {
      entity: ENTITY,
      entityId: A,
      kind: 'create',
      payload: {},
      baseVersion: null,
    });
    await outbox.enqueue(db, {
      entity: ENTITY,
      entityId: A,
      kind: 'delete',
      payload: {},
      baseVersion: null,
    });

    expect(await outbox.count(db)).toBe(0);
  });

  it('não funde com operação que já foi tentada', async () => {
    const { db, outbox } = await setup();
    const base = { entity: ENTITY, entityId: A, baseVersion: 2 } as const;
    await outbox.enqueue(db, { ...base, kind: 'update', payload: { title: 'a' } });
    await db.run('UPDATE outbox SET attempts = 1');

    await outbox.enqueue(db, { ...base, kind: 'update', payload: { title: 'b' } });

    expect((await outbox.list(db)).map((operation) => operation.payload)).toEqual([
      { title: 'a' },
      { title: 'b' },
    ]);
  });

  it('cancela só o delete pendente que está no fim da fila', async () => {
    const { db, outbox } = await setup();
    const base = { entity: ENTITY, entityId: A, baseVersion: 2 } as const;
    await outbox.enqueue(db, { ...base, kind: 'update', payload: { title: 'a' } });

    expect(await outbox.cancelPendingDelete(db, ENTITY, A)).toBe(false);

    await outbox.enqueue(db, { ...base, kind: 'delete', payload: {} });
    expect(await outbox.cancelPendingDelete(db, ENTITY, A)).toBe(true);
    expect((await outbox.list(db)).map((operation) => operation.kind)).toEqual(['update']);

    await outbox.enqueue(db, { ...base, kind: 'delete', payload: {} });
    await db.run("UPDATE outbox SET status = 'in_flight' WHERE kind = 'delete'");
    expect(await outbox.cancelPendingDelete(db, ENTITY, A)).toBe(false);
  });

  it('deriva o estado de sync pela pior operação da entidade', async () => {
    const { db, outbox } = await setup();
    await outbox.enqueue(db, {
      entity: ENTITY,
      entityId: A,
      kind: 'update',
      payload: { a: 1 },
      baseVersion: 1,
    });
    await outbox.enqueue(db, {
      entity: ENTITY,
      entityId: B,
      kind: 'update',
      payload: { a: 1 },
      baseVersion: 1,
    });
    await outbox.enqueue(db, {
      entity: ENTITY,
      entityId: B,
      kind: 'delete',
      payload: {},
      baseVersion: 1,
    });

    expect(await outbox.stateOf(db, ENTITY, A)).toBe('pending');
    expect(await outbox.stateOf(db, ENTITY, 'nenhum')).toBe('synced');
    expect(await outbox.hasOps(db, ENTITY, A)).toBe(true);
    expect(await outbox.hasOps(db, ENTITY, 'nenhum')).toBe(false);

    await db.run(`UPDATE outbox SET status = 'in_flight' WHERE entity_id = ? AND kind = 'update'`, [
      B,
    ]);
    expect(await outbox.stateOf(db, ENTITY, B)).toBe('syncing');

    await db.run(`UPDATE outbox SET status = 'failed' WHERE entity_id = ? AND kind = 'delete'`, [
      B,
    ]);
    expect(await outbox.statesOf(db, ENTITY)).toEqual(
      new Map([
        [A, 'pending'],
        [B, 'failed'],
      ]),
    );
  });

  it('recusa entidade sem regras e dado corrompido', async () => {
    const { db, outbox } = await setup();
    await expect(
      outbox.enqueue(db, {
        entity: 'order',
        entityId: A,
        kind: 'create',
        payload: {},
        baseVersion: null,
      }),
    ).rejects.toThrow('Entidade sem regras na fila: order');

    await db.run(
      "INSERT INTO outbox (op_id, entity, entity_id, kind, payload, created_at) VALUES ('x', 'ticket', 'z', 'create', '[1]', 0)",
    );
    await expect(outbox.list(db)).rejects.toThrow('Payload da fila não é um objeto');
  });
});
