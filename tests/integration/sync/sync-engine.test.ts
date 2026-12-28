import type { TicketRecord } from '@contracts/ticket.ts';

import type { TicketId } from '@/features/tickets/model';
import { MAX_ATTEMPTS, type SyncNotice } from '@/modules/offline';

import { createSyncHarness, type SyncHarness } from '../../support/sync';
import { TICKET_FORM } from '../../support/tickets';

async function serverVersion(harness: SyncHarness, id: TicketId) {
  const row = await harness.db.first('SELECT server_version FROM tickets WHERE id = ?', [id]);
  return row?.server_version;
}

async function createSynced(harness: SyncHarness, values = TICKET_FORM) {
  const ticket = await harness.service.create(values);
  await harness.engine.syncNow();
  return ticket;
}

async function startOffline() {
  const harness = await createSyncHarness({ online: false });
  await harness.engine.start();
  return harness;
}

function collectNotices(harness: SyncHarness) {
  const notices: SyncNotice[] = [];
  harness.engine.onNotice((notice) => notices.push(notice));
  return notices;
}

describe('SyncEngine (SQLite real + servidor falso)', () => {
  it('envia o chamado criado offline quando a conexão volta e marca como sincronizado', async () => {
    const harness = await startOffline();
    const ticket = await harness.service.create(TICKET_FORM);
    await harness.engine.syncNow();
    expect(harness.server.pushes).toHaveLength(0);
    expect(harness.engine.getStatus()).toEqual({ phase: 'offline', pending: 1, failed: 0 });

    harness.connectivity.set(true);
    await harness.engine.syncNow({ pull: true });

    expect(harness.server.tickets.get(ticket.id)?.title).toBe(TICKET_FORM.title);
    expect(await harness.outbox.count(harness.db)).toBe(0);
    expect(await serverVersion(harness, ticket.id)).toBe(1);
    expect((await harness.service.get(ticket.id))?.sync).toBe('synced');
    expect(harness.engine.getStatus()).toEqual({ phase: 'idle', pending: 0, failed: 0 });
  });

  it('manda uma op por chamado em cada lote e rebaseia a seguinte com a versão nova (I5)', async () => {
    const harness = await startOffline();
    const a = await harness.service.create(TICKET_FORM);
    await harness.service.resolve(a.id, { costCents: 9_000, note: null });
    const b = await harness.service.create({ ...TICKET_FORM, title: 'Outro chamado' });

    harness.connectivity.set(true);
    await harness.engine.syncNow();

    expect(harness.server.pushes.map((batch) => batch.map((op) => op.kind))).toEqual([
      ['create', 'create'],
      ['update'],
    ]);
    expect(harness.server.pushes[1]?.[0]?.baseVersion).toBe(1);
    expect(harness.server.tickets.get(a.id)).toMatchObject({
      status: 'resolved',
      resolutionCostCents: 9_000,
      version: 2,
    });
    expect(harness.server.tickets.has(b.id)).toBe(true);
    expect(await harness.outbox.count(harness.db)).toBe(0);
  });

  it('edição feita durante o envio fica na fila, sobre a versão nova, e não some da tela', async () => {
    const harness = await createSyncHarness();
    const ticket = await harness.service.create(TICKET_FORM);
    harness.server.onBeforeRespond(async () => {
      harness.server.onBeforeRespond(null);
      await harness.service.update(ticket.id, { ...TICKET_FORM, urgency: 'low' });
    });

    await harness.engine.syncNow();

    expect(harness.server.pushes.map((batch) => batch[0]?.kind)).toEqual(['create', 'update']);
    expect(harness.server.pushes[1]?.[0]).toMatchObject({
      baseVersion: 1,
      payload: { urgency: 'low' },
    });
    expect(harness.server.tickets.get(ticket.id)?.urgency).toBe('low');
    expect((await harness.service.get(ticket.id))?.ticket.urgency).toBe('low');
  });

  it('resposta perdida: o reenvio com o mesmo op_id recebe duplicate e a op sai (I3, I4)', async () => {
    const harness = await createSyncHarness();
    const ticket = await harness.service.create(TICKET_FORM);
    harness.server.fail('lose_response');

    await harness.engine.syncNow();
    const [pending] = await harness.outbox.list(harness.db);
    expect(pending).toMatchObject({ status: 'pending', attempts: 1, lastError: 'timeout' });
    expect(harness.server.tickets.has(ticket.id)).toBe(true);

    harness.advance(2_000);
    await harness.engine.syncNow();

    expect(harness.server.pushes.map((batch) => batch[0]?.opId)).toEqual([
      pending?.opId,
      pending?.opId,
    ]);
    expect(await harness.outbox.count(harness.db)).toBe(0);
    expect(harness.server.tickets.size).toBe(1);
  });

  it('erro temporário: backoff crescente, depois falha definitiva; "tentar de novo" reenvia', async () => {
    const harness = await createSyncHarness();
    const ticket = await harness.service.create(TICKET_FORM);
    harness.server.fail(
      ...Array.from({ length: MAX_ATTEMPTS }, () => ({
        kind: 'temporary' as const,
        detail: 'http_503',
      })),
    );

    const waits: number[] = [];
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      await harness.engine.syncNow();
      const [op] = await harness.outbox.list(harness.db);
      if (op?.status === 'pending') {
        waits.push(op.nextAttemptAt - harness.clock.now.getTime());
        harness.advance(op.nextAttemptAt - harness.clock.now.getTime());
      }
    }

    expect(waits).toEqual([1_500, 3_000, 6_000, 12_000, 24_000, 48_000, 96_000]);
    expect((await harness.service.get(ticket.id))?.sync).toBe('failed');
    expect(harness.engine.getStatus()).toEqual({ phase: 'error', pending: 0, failed: 1 });

    await harness.engine.retry('ticket', ticket.id);
    expect(harness.server.tickets.has(ticket.id)).toBe(true);
    expect(harness.engine.getStatus().phase).toBe('idle');
  });

  it('rejeição definitiva trava só aquele chamado e nada é descartado sozinho (I7)', async () => {
    const harness = await createSyncHarness();
    const blocked = await createSynced(harness);
    harness.server.editElsewhere(blocked.id, { status: 'in_progress' });
    await harness.db.run('UPDATE tickets SET server_version = 2 WHERE id = ?', [blocked.id]);
    await harness.service.remove(blocked.id);
    await harness.db.run('UPDATE outbox SET next_attempt_at = 0');
    const other = await harness.service.create({ ...TICKET_FORM, title: 'Outro' });

    await harness.engine.syncNow();

    expect(await harness.outbox.failureOf(harness.db, 'ticket', blocked.id)).toBe(
      'ticket_in_progress',
    );
    expect(harness.server.tickets.has(other.id)).toBe(true);
    expect(await harness.outbox.count(harness.db)).toBe(1);
  });

  describe('conflitos', () => {
    it('edição em outro aparelho: reenvia o que foi editado aqui com a versão nova e op_id novo', async () => {
      const harness = await createSyncHarness();
      const ticket = await createSynced(harness);
      harness.server.editElsewhere(ticket.id, { title: 'Título do outro aparelho' });
      await harness.service.update(ticket.id, { ...TICKET_FORM, urgency: 'low' });

      await harness.engine.syncNow();

      const [conflicted, resent] = harness.server.pushes.slice(1).map((batch) => batch[0]);
      expect(resent?.opId).not.toBe(conflicted?.opId);
      expect(resent).toMatchObject({ baseVersion: 2, payload: { urgency: 'low' } });
      expect(harness.server.tickets.get(ticket.id)).toMatchObject({
        title: 'Título do outro aparelho',
        urgency: 'low',
        version: 3,
      });
      expect((await harness.service.get(ticket.id))?.ticket).toMatchObject({
        title: 'Título do outro aparelho',
        urgency: 'low',
      });
    });

    it('chamado excluído em outro aparelho: a exclusão vence e o síndico é avisado', async () => {
      const harness = await createSyncHarness();
      const notices = collectNotices(harness);
      const ticket = await createSynced(harness);
      harness.server.editElsewhere(ticket.id, { deletedAt: '2026-12-24T15:00:00.000Z' });
      await harness.service.update(ticket.id, { ...TICKET_FORM, title: 'Editado aqui' });

      await harness.engine.syncNow();

      expect(await harness.service.get(ticket.id)).toBeNull();
      expect(await harness.outbox.count(harness.db)).toBe(0);
      expect(notices).toEqual([
        { entity: 'ticket', entityId: ticket.id, code: 'deleted_elsewhere' },
      ]);
    });

    it('chamado que entrou em andamento: a exclusão é cancelada e o chamado volta', async () => {
      const harness = await createSyncHarness();
      const notices = collectNotices(harness);
      const ticket = await createSynced(harness);
      harness.server.editElsewhere(ticket.id, {
        status: 'in_progress',
        assignedProfessionalName: 'Carlos Serralheiro',
      });
      await harness.service.remove(ticket.id);
      harness.advance(10_000);

      await harness.engine.syncNow();

      expect((await harness.service.get(ticket.id))?.ticket).toMatchObject({
        status: 'in_progress',
        assignedProfessionalName: 'Carlos Serralheiro',
        deletedAt: null,
      });
      expect(notices.map((notice) => notice.code)).toEqual(['delete_cancelled_in_progress']);
    });
  });

  describe('sessão expirada (401)', () => {
    it('renova a sessão uma vez e reenvia', async () => {
      const harness = await createSyncHarness();
      harness.refreshSession.mockResolvedValue(true);
      harness.server.fail({ kind: 'unauthorized' });
      const ticket = await harness.service.create(TICKET_FORM);

      await harness.engine.syncNow();

      expect(harness.refreshSession).toHaveBeenCalledTimes(1);
      expect(harness.server.tickets.has(ticket.id)).toBe(true);
    });

    it('sem renovar, pausa a fila e mantém a op pendente', async () => {
      const harness = await createSyncHarness();
      harness.server.fail({ kind: 'unauthorized' });
      await harness.service.create(TICKET_FORM);

      await harness.engine.syncNow({ pull: true });

      expect(harness.engine.getStatus()).toEqual({ phase: 'paused', pending: 1, failed: 0 });
      expect((await harness.outbox.list(harness.db))[0]?.status).toBe('pending');
    });
  });

  it('op que ficou em voo quando o app morreu volta para a fila no início', async () => {
    const harness = await createSyncHarness();
    const ticket = await harness.service.create(TICKET_FORM);
    await harness.db.run("UPDATE outbox SET status = 'in_flight', attempts = 1");

    await harness.engine.start();

    expect(harness.server.tickets.has(ticket.id)).toBe(true);
    expect(await harness.outbox.count(harness.db)).toBe(0);
    harness.engine.stop();
  });

  describe('pull', () => {
    function remoteRecord(id: string, title: string): TicketRecord {
      return {
        id,
        title,
        description: null,
        location: 'Hall',
        category: 'electrical',
        urgency: 'medium',
        status: 'open',
        assignedProfessionalName: null,
        resolvedAt: null,
        resolutionCostCents: null,
        resolutionNote: null,
        version: 1,
        createdAt: '2026-12-24T10:00:00.000Z',
        updatedAt: '2026-12-24T10:00:00.000Z',
        deletedAt: null,
      };
    }

    it('traz em páginas o que foi criado em outro aparelho e guarda o cursor', async () => {
      const harness = await createSyncHarness({ pullLimit: 2 });
      for (const n of [1, 2, 3]) {
        harness.server.seed(
          remoteRecord(`c0000000-0000-4000-8000-00000000000${String(n)}`, `Remoto ${String(n)}`),
        );
      }

      await harness.engine.syncNow({ pull: true });

      expect((await harness.service.list()).map((view) => view.ticket.title).sort()).toEqual([
        'Remoto 1',
        'Remoto 2',
        'Remoto 3',
      ]);
      expect(await harness.db.first('SELECT cursor FROM sync_state')).not.toBeNull();

      harness.server.editElsewhere('c0000000-0000-4000-8000-000000000002', {
        title: 'Remoto 2 editado',
      });
      await harness.engine.syncNow({ pull: true });
      expect(
        (await harness.service.get('c0000000-0000-4000-8000-000000000002' as TicketId))?.ticket
          .title,
      ).toBe('Remoto 2 editado');
    });

    it('não sobrescreve chamado com alteração na fila (I2)', async () => {
      const harness = await createSyncHarness();
      const ticket = await createSynced(harness);
      harness.connectivity.set(false);
      await harness.service.update(ticket.id, { ...TICKET_FORM, title: 'Editado offline' });
      harness.server.editElsewhere(ticket.id, { urgency: 'low' });

      harness.connectivity.set(true);
      harness.server.fail({ kind: 'temporary', detail: 'http_503' });
      await harness.engine.syncNow({ pull: true });

      expect((await harness.service.get(ticket.id))?.ticket.title).toBe('Editado offline');
    });

    it('página com registro inválido não grava nada nem avança o cursor (I6)', async () => {
      const harness = await createSyncHarness();
      harness.server.seed(remoteRecord('c0000000-0000-4000-8000-000000000001', 'Válido'));
      harness.server.seed({
        ...remoteRecord('c0000000-0000-4000-8000-000000000002', 'x'),
        status: 'archived',
      } as unknown as TicketRecord);

      await harness.engine.syncNow({ pull: true });

      expect(await harness.service.list()).toEqual([]);
      expect(await harness.db.first('SELECT cursor FROM sync_state')).toBeNull();
      expect(harness.logger.error).toHaveBeenCalled();
    });
  });

  describe('descartar alteração com falha', () => {
    it('volta para o estado do servidor e limpa a fila', async () => {
      const harness = await createSyncHarness();
      const ticket = await createSynced(harness);
      await harness.service.update(ticket.id, { ...TICKET_FORM, title: 'Vai falhar' });
      harness.server.fail({ kind: 'definitive', detail: 'invalid_request' });
      await harness.engine.syncNow();

      expect(await harness.engine.discard('ticket', ticket.id)).toEqual({
        ok: true,
        value: undefined,
      });

      expect(await harness.service.get(ticket.id)).toMatchObject({
        ticket: { title: TICKET_FORM.title },
        sync: 'synced',
      });
    });

    it('chamado que nunca chegou ao servidor some do aparelho; offline não descarta', async () => {
      const harness = await createSyncHarness();
      const ticket = await harness.service.create(TICKET_FORM);
      harness.server.fail({ kind: 'definitive', detail: 'invalid_request' });
      await harness.engine.syncNow();

      harness.connectivity.set(false);
      expect(await harness.engine.discard('ticket', ticket.id)).toEqual({
        ok: false,
        error: 'offline',
      });

      harness.connectivity.set(true);
      await harness.engine.discard('ticket', ticket.id);
      expect(await harness.service.get(ticket.id)).toBeNull();
      expect(await harness.outbox.count(harness.db)).toBe(0);
    });
  });

  describe('gatilhos', () => {
    it('mudança local agenda o envio com debounce; backoff agenda o despertar', async () => {
      const harness = await createSyncHarness();
      await harness.engine.start();
      harness.server.fail({ kind: 'temporary', detail: 'http_503' });

      await harness.service.create(TICKET_FORM);
      expect(harness.timers.scheduled()).toEqual([500]);

      harness.timers.runAll();
      await harness.engine.syncNow();
      expect(harness.timers.scheduled()).toEqual([1_500]);
      harness.engine.stop();
      expect(harness.timers.scheduled()).toEqual([]);
    });

    it('conexão voltando dispara a sincronização e avisa quem observa o estado', async () => {
      const harness = await startOffline();
      const listener = jest.fn();
      harness.engine.subscribe(listener);
      const ticket = await harness.service.create(TICKET_FORM);

      harness.connectivity.set(true);
      await harness.engine.syncNow();

      expect(harness.server.tickets.has(ticket.id)).toBe(true);
      expect(listener).toHaveBeenCalled();
      harness.engine.stop();
    });
  });

  describe('respostas incompletas e falhas no pull', () => {
    it('op sem resposta ou com rejeição temporária volta para a fila com espera', async () => {
      const harness = await createSyncHarness();
      const a = await harness.service.create(TICKET_FORM);
      const b = await harness.service.create({ ...TICKET_FORM, title: 'Segundo' });
      harness.server.rewriteNext((results) => [
        { opId: results[1]?.opId ?? '', status: 'rejected', code: 'lock_timeout', retryable: true },
      ]);

      await harness.engine.syncNow();

      const ops = await harness.outbox.list(harness.db);
      expect(ops.map((op) => [op.entityId, op.status, op.lastError])).toEqual([
        [a.id, 'pending', 'missing_result'],
        [b.id, 'pending', 'lock_timeout'],
      ]);
      expect(harness.timers.scheduled()).toEqual([1_500]);

      harness.advance(1_500);
      harness.timers.runAll();
      await harness.engine.syncNow();
      expect(await harness.outbox.count(harness.db)).toBe(0);
    });

    it('pull com falha temporária registra e segue; com 401 pausa', async () => {
      const harness = await createSyncHarness();
      harness.server.failPull({ kind: 'temporary', detail: 'http_502' });
      await harness.engine.syncNow({ pull: true });
      expect(harness.logger.warn).toHaveBeenCalled();
      expect(harness.engine.getStatus().phase).toBe('idle');

      harness.server.failPull({ kind: 'unauthorized' });
      await harness.engine.syncNow({ pull: true });
      expect(harness.engine.getStatus().phase).toBe('paused');
    });
  });

  it('perder a conexão atualiza o estado; quem cancelou a assinatura não é mais avisado', async () => {
    const harness = await createSyncHarness();
    await harness.engine.start();
    const status = jest.fn();
    const notice = jest.fn();
    harness.engine.subscribe(status)();
    harness.engine.onNotice(notice)();
    await harness.service.create(TICKET_FORM);

    harness.connectivity.set(false);
    await harness.engine.syncNow();

    expect(harness.engine.getStatus()).toEqual({ phase: 'offline', pending: 1, failed: 0 });
    expect(status).not.toHaveBeenCalled();
    expect(notice).not.toHaveBeenCalled();
    harness.engine.stop();
  });

  it('parar no meio do envio não aplica a resposta e devolve a op para a fila', async () => {
    const harness = await createSyncHarness();
    await harness.service.create(TICKET_FORM);
    harness.server.onBeforeRespond(() => {
      harness.engine.stop();
      return Promise.resolve();
    });

    const run = harness.engine.syncNow();
    await harness.engine.idle();
    await run;

    expect((await harness.outbox.list(harness.db))[0]?.status).toBe('pending');
    await expect(harness.engine.idle()).resolves.toBeUndefined();
  });

  it('edição que chega enquanto o lote é montado não se perde', async () => {
    const harness = await createSyncHarness();
    const ticket = await createSynced(harness);
    await harness.service.update(ticket.id, { ...TICKET_FORM, title: 'Primeira edição' });

    // Força a edição a acontecer logo depois de a fila escolher as ops do lote.
    const readyHeads = harness.outbox.readyHeads;
    const pending: { edit?: Promise<unknown> } = {};
    jest.spyOn(harness.outbox, 'readyHeads').mockImplementation(async (runner, ...rest) => {
      const ops = await readyHeads(runner, ...rest);
      pending.edit ??= harness.service.update(ticket.id, {
        ...TICKET_FORM,
        title: 'Segunda edição',
      });
      // Fora de transação nada segura a edição: ela termina antes de as ops serem marcadas.
      if (runner === harness.db) await pending.edit;
      return ops;
    });

    await harness.engine.syncNow();
    await pending.edit;
    await harness.engine.syncNow();

    expect(harness.server.tickets.get(ticket.id)?.title).toBe('Segunda edição');
    expect((await harness.service.get(ticket.id))?.ticket.title).toBe('Segunda edição');
  });

  describe('flushEntity', () => {
    it('sobe na hora todas as ops do chamado e confirma que ele chegou ao servidor', async () => {
      const harness = await startOffline();
      const ticket = await harness.service.create(TICKET_FORM);
      await harness.service.resolve(ticket.id, { costCents: null, note: null });
      harness.connectivity.set(true);

      expect(await harness.engine.flushEntity('ticket', ticket.id)).toEqual({
        ok: true,
        value: undefined,
      });

      expect(harness.server.tickets.get(ticket.id)?.status).toBe('resolved');
      harness.engine.stop();
    });

    it('sem nada na fila responde na hora; offline não tenta', async () => {
      const harness = await createSyncHarness();
      const ticket = await createSynced(harness);
      const pushes = harness.server.pushes.length;

      expect(await harness.engine.flushEntity('ticket', ticket.id)).toEqual({
        ok: true,
        value: undefined,
      });
      expect(harness.server.pushes).toHaveLength(pushes);

      harness.connectivity.set(false);
      expect(await harness.engine.flushEntity('ticket', ticket.id)).toEqual({
        ok: false,
        error: 'offline',
      });
    });

    it.each([
      [{ kind: 'definitive', detail: 'invalid_request' } as const, 'failed'],
      [{ kind: 'temporary', detail: 'http_503' } as const, 'unavailable'],
      [{ kind: 'unauthorized' } as const, 'unauthorized'],
    ])('falha %o vira %s', async (failure, error) => {
      const harness = await createSyncHarness();
      const ticket = await harness.service.create(TICKET_FORM);
      harness.server.fail(failure);

      expect(await harness.engine.flushEntity('ticket', ticket.id)).toEqual({ ok: false, error });
    });
  });
});
