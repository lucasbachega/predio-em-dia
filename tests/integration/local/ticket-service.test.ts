import type { TicketId } from '@/features/tickets/model/ticket';
import { UNDO_WINDOW_MS } from '@/features/tickets/services/queue-operations';

import { createTicketsHarness, TICKET_FORM } from '../../support/tickets';

const MISSING = 'ffffffff-ffff-4fff-8fff-ffffffffffff' as TicketId;

async function kinds(harness: Awaited<ReturnType<typeof createTicketsHarness>>) {
  return (await harness.outbox.list(harness.db)).map((operation) => operation.kind);
}

// Simula o ack do servidor para o chamado (a Etapa 5 faz isso pela fila).
async function markSynced(
  harness: Awaited<ReturnType<typeof createTicketsHarness>>,
  id: TicketId,
  version = 1,
) {
  await harness.db.run('DELETE FROM outbox WHERE entity_id = ?', [id]);
  await harness.db.run('UPDATE tickets SET server_version = ? WHERE id = ?', [version, id]);
}

describe('TicketService com SQLite real', () => {
  it('cria o chamado e a operação na fila, e a lista mostra pendente', async () => {
    const harness = await createTicketsHarness();

    const ticket = await harness.service.create(TICKET_FORM);

    expect(await harness.service.list()).toEqual([{ ticket, sync: 'pending' }]);
    expect(await harness.outbox.list(harness.db)).toEqual([
      expect.objectContaining({
        entity: 'ticket',
        entityId: ticket.id,
        kind: 'create',
        baseVersion: null,
        payload: {
          title: TICKET_FORM.title,
          description: null,
          location: 'Garagem',
          category: 'gates',
          urgency: 'high',
        },
      }),
    ]);
  });

  it('os dados continuam lá depois de "reabrir o app"', async () => {
    const harness = await createTicketsHarness();
    const ticket = await harness.service.create(TICKET_FORM);

    const reopened = harness.rebuild();

    expect(await reopened.get(ticket.id)).toEqual({ ticket, sync: 'pending', syncError: null });
  });

  it('edições antes do envio entram no create; resolver vira uma operação separada', async () => {
    const harness = await createTicketsHarness();
    const { id } = await harness.service.create(TICKET_FORM);

    await harness.service.update(id, { ...TICKET_FORM, title: 'Portão parado' });
    await harness.service.resolve(id, { costCents: 12_000, note: null });

    const operations = await harness.outbox.list(harness.db);
    expect(operations.map((operation) => operation.kind)).toEqual(['create', 'update']);
    expect(operations[0]?.payload).toMatchObject({ title: 'Portão parado' });
    expect(operations[1]?.payload).toEqual({
      status: 'resolved',
      resolutionCostCents: 12_000,
      resolutionNote: null,
    });
  });

  it('chamado sincronizado: o update leva o base_version e só os campos alterados', async () => {
    const harness = await createTicketsHarness();
    const { id } = await harness.service.create(TICKET_FORM);
    await markSynced(harness, id, 3);

    const result = await harness.service.update(id, { ...TICKET_FORM, urgency: 'low' });

    expect(result.ok && result.value.urgency).toBe('low');
    expect(await harness.outbox.list(harness.db)).toEqual([
      expect.objectContaining({ kind: 'update', baseVersion: 3, payload: { urgency: 'low' } }),
    ]);
    expect((await harness.service.get(id))?.sync).toBe('pending');
  });

  it('salvar sem mudanças não grava nem avisa', async () => {
    const harness = await createTicketsHarness();
    const { id } = await harness.service.create(TICKET_FORM);
    await markSynced(harness, id);
    const listener = jest.fn();
    harness.changes.subscribe('ticket', listener);

    await harness.service.update(id, TICKET_FORM);

    expect(await harness.outbox.count(harness.db)).toBe(0);
    expect(listener).not.toHaveBeenCalled();
  });

  it('reabrir limpa a resolução também na linha local', async () => {
    const harness = await createTicketsHarness();
    const { id } = await harness.service.create(TICKET_FORM);
    await harness.service.resolve(id, { costCents: 100, note: 'feito' });

    const result = await harness.service.reopen(id);

    expect(result.ok && result.value).toMatchObject({
      status: 'open',
      resolvedAt: null,
      resolutionCostCents: null,
      resolutionNote: null,
    });
    expect((await harness.service.get(id))?.ticket.status).toBe('open');
  });

  it('regra violada e chamado inexistente voltam como erro, sem gravar', async () => {
    const harness = await createTicketsHarness();
    const { id } = await harness.service.create(TICKET_FORM);

    expect(await harness.service.reopen(id)).toEqual({
      ok: false,
      error: { kind: 'rule', code: 'invalid_transition' },
    });
    expect(await harness.service.update(MISSING, TICKET_FORM)).toEqual({
      ok: false,
      error: { kind: 'not_found' },
    });
    await harness.db.run("UPDATE tickets SET status = 'in_progress'");
    expect(await harness.service.remove(id)).toEqual({
      ok: false,
      error: { kind: 'rule', code: 'ticket_in_progress' },
    });
    expect(await kinds(harness)).toEqual(['create']);
  });

  it('falha no meio da escrita não deixa chamado sem operação', async () => {
    const harness = await createTicketsHarness();
    await harness.db.exec(
      "CREATE TRIGGER fail_outbox BEFORE INSERT ON outbox BEGIN SELECT RAISE(ABORT, 'disco cheio'); END;",
    );

    await expect(harness.service.create(TICKET_FORM)).rejects.toThrow('disco cheio');

    expect(await harness.service.list()).toEqual([]);
  });

  describe('excluir e desfazer', () => {
    it('chamado nunca enviado: excluir cancela o create e desfazer recria com os dados atuais', async () => {
      const harness = await createTicketsHarness();
      const { id } = await harness.service.create(TICKET_FORM);
      await harness.service.update(id, { ...TICKET_FORM, title: 'Título novo' });

      await harness.service.remove(id);
      expect(await harness.outbox.count(harness.db)).toBe(0);
      expect(await harness.service.list()).toEqual([]);
      expect(await harness.service.get(id)).toBeNull();

      const restored = await harness.service.restore(id);
      expect(restored.ok && restored.value.deletedAt).toBeNull();
      const operations = await harness.outbox.list(harness.db);
      expect(operations).toEqual([
        expect.objectContaining({
          kind: 'create',
          payload: expect.objectContaining({ title: 'Título novo' }) as unknown,
        }),
      ]);
    });

    it('chamado sincronizado: o delete espera a janela de desfazer e desfazer o remove', async () => {
      const harness = await createTicketsHarness();
      const { id } = await harness.service.create(TICKET_FORM);
      await markSynced(harness, id, 2);
      await harness.service.update(id, { ...TICKET_FORM, urgency: 'medium' });

      await harness.service.remove(id);
      const operations = await harness.outbox.list(harness.db);
      expect(operations.map((operation) => operation.kind)).toEqual(['update', 'delete']);
      expect(operations[1]).toMatchObject({
        baseVersion: 2,
        nextAttemptAt: harness.clock.now.getTime() + UNDO_WINDOW_MS,
      });

      await harness.service.restore(id);
      expect(await kinds(harness)).toEqual(['update']);
      expect((await harness.service.get(id))?.ticket.urgency).toBe('medium');
    });

    it('depois que o delete saiu do aparelho, desfazer não é mais possível', async () => {
      const harness = await createTicketsHarness();
      const { id } = await harness.service.create(TICKET_FORM);
      await markSynced(harness, id);
      await harness.service.remove(id);
      await harness.db.run("UPDATE outbox SET status = 'in_flight', attempts = 1");

      expect(await harness.service.restore(id)).toEqual({
        ok: false,
        error: { kind: 'rule', code: 'undo_unavailable' },
      });
      expect(await harness.service.get(id)).toBeNull();
    });

    it('desfazer em chamado que não está excluído não faz nada', async () => {
      const harness = await createTicketsHarness();
      const ticket = await harness.service.create(TICKET_FORM);

      expect(await harness.service.restore(ticket.id)).toEqual({ ok: true, value: ticket });
      expect(await kinds(harness)).toEqual(['create']);
    });
  });

  it('cada escrita avisa as telas', async () => {
    const harness = await createTicketsHarness();
    const listener = jest.fn();
    harness.changes.subscribe('ticket', listener);

    const { id } = await harness.service.create(TICKET_FORM);
    await harness.service.resolve(id, { costCents: null, note: null });
    await harness.service.reopen(MISSING);

    expect(listener).toHaveBeenCalledTimes(2);
  });
});
