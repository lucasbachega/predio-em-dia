import { openNodeSqlite } from '@tests/support/node-sqlite';
import { LOCAL_MODULES } from '@tests/support/tickets';

import { createLocalDatabase, type LocalModule } from '@/modules/database/local-database';

const notes: LocalModule = {
  tables: ['notes'],
  migrations: [
    { id: 'notes/001', sql: 'CREATE TABLE notes (id TEXT PRIMARY KEY, body TEXT NOT NULL);' },
    { id: 'notes/002', sql: 'ALTER TABLE notes ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;' },
  ],
};

function setup(db = openNodeSqlite()) {
  const connect = jest.fn(() => Promise.resolve(db));
  return { db, connect, local: createLocalDatabase({ connect, modules: [notes], now: () => 1 }) };
}

describe('createLocalDatabase', () => {
  it('aplica as migrações uma vez e abre a conexão uma vez', async () => {
    const { db, connect, local } = setup();

    await local.open();
    await local.open();
    await createLocalDatabase({ connect, modules: [notes], now: () => 2 }).open();

    expect(connect).toHaveBeenCalledTimes(2);
    expect(await db.all('SELECT id FROM _migrations ORDER BY id')).toEqual([
      { id: 'notes/001' },
      { id: 'notes/002' },
    ]);
    await db.run("INSERT INTO notes (id, body, pinned) VALUES ('1', 'a', 1)");
  });

  it('migração com erro não fica marcada como aplicada', async () => {
    const db = openNodeSqlite();
    const broken: LocalModule = {
      tables: [],
      migrations: [
        { id: 'broken/001', sql: 'CREATE TABLE ok (a TEXT); CREATE TABLE ok (a TEXT);' },
      ],
    };
    const local = createLocalDatabase({
      connect: () => Promise.resolve(db),
      modules: [broken],
      now: () => 1,
    });

    await expect(local.open()).rejects.toThrow();
    expect(await db.all('SELECT id FROM _migrations')).toEqual([]);
  });

  it('tenta abrir de novo depois de uma falha', async () => {
    const db = openNodeSqlite();
    const connect = jest
      .fn<Promise<typeof db>, []>()
      .mockRejectedValueOnce(new Error('disco cheio'))
      .mockResolvedValue(db);
    const local = createLocalDatabase({ connect, modules: [notes], now: () => 1 });

    await expect(local.open()).rejects.toThrow('disco cheio');
    await expect(local.open()).resolves.toBe(db);
  });

  it('mantém os dados do mesmo usuário e apaga os de outro usuário', async () => {
    const { db, local } = setup();

    await local.claimFor('user-a');
    await db.run("INSERT INTO notes (id, body) VALUES ('1', 'de A')");

    await local.claimFor('user-a');
    expect(await db.all('SELECT id FROM notes')).toHaveLength(1);

    await local.claimFor('user-b');
    expect(await db.all('SELECT id FROM notes')).toHaveLength(0);
    expect(await db.first("SELECT value FROM _meta WHERE key = 'owner_user_id'")).toEqual({
      value: 'user-b',
    });
  });

  it('wipe apaga os dados e o dono', async () => {
    const { db, local } = setup();
    await local.claimFor('user-a');
    await db.run("INSERT INTO notes (id, body) VALUES ('1', 'x')");

    await local.wipe();

    expect(await db.all('SELECT id FROM notes')).toEqual([]);
    expect(await db.all('SELECT key FROM _meta')).toEqual([]);
  });
});

describe('banco local do app', () => {
  it('as migrações reais sobem do zero e o outro usuário não vê os dados do anterior', async () => {
    const sqlite = openNodeSqlite();
    const local = createLocalDatabase({
      connect: () => Promise.resolve(sqlite),
      modules: LOCAL_MODULES,
      now: () => 0,
    });

    const db = await local.claimFor('user-a');
    await db.run(
      `INSERT INTO tickets (id, title, location, category, urgency, status, created_at, updated_at)
       VALUES ('t', 'Lâmpada', 'Hall', 'electrical', 'low', 'open', 'x', 'x')`,
    );
    await db.run(
      "INSERT INTO outbox (op_id, entity, entity_id, kind, payload, created_at) VALUES ('o', 'ticket', 't', 'create', '{}', 0)",
    );

    await local.claimFor('user-b');

    expect(await db.all('SELECT id FROM tickets')).toEqual([]);
    expect(await db.all('SELECT seq FROM outbox')).toEqual([]);
  });
});
