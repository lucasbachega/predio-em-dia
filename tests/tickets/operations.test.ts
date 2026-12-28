import { aTicket } from '@tests/factories/ticket';

import {
  createTicket,
  deleteTicket,
  editTicket,
  reopenTicket,
  resolveTicket,
  restoreTicket,
} from '@/features/tickets/model/operations';
import type { TicketId } from '@/features/tickets/model/ticket';

const NOW = '2026-12-24T12:00:00.000Z';
const DELETED = aTicket({ deletedAt: '2026-12-23T00:00:00.000Z' });
const form = {
  title: 'Portão travando',
  description: null,
  location: 'Garagem',
  category: 'gates',
  urgency: 'high',
} as const;

describe('createTicket', () => {
  it('nasce aberto, sem resolução e com as datas de agora', () => {
    const ticket = createTicket('t-1' as TicketId, form, NOW);
    expect(ticket).toMatchObject({
      id: 't-1',
      ...form,
      status: 'open',
      resolvedAt: null,
      createdAt: NOW,
      updatedAt: NOW,
      deletedAt: null,
    });
  });
});

describe('editTicket', () => {
  const current = aTicket({ ...form, title: 'Portão' });

  it('o patch leva só os campos que mudaram', () => {
    const result = editTicket(current, form, NOW);
    expect(result).toEqual({
      ok: true,
      value: {
        ticket: { ...current, title: 'Portão travando', updatedAt: NOW },
        patch: { title: 'Portão travando' },
      },
    });
  });

  it('sem mudança não gera patch', () => {
    expect(editTicket(aTicket(form), form, NOW)).toEqual({ ok: true, value: null });
  });

  it('recusa chamado excluído', () => {
    expect(editTicket(DELETED, form, NOW)).toEqual({ ok: false, error: 'ticket_deleted' });
  });
});

describe('resolveTicket', () => {
  it('preenche a resolução e manda status, custo e observação', () => {
    const result = resolveTicket(aTicket(), { costCents: 15_000, note: 'Trocada' }, NOW);
    expect(result.ok && result.value).toEqual({
      ticket: expect.objectContaining({
        status: 'resolved',
        resolvedAt: NOW,
        resolutionCostCents: 15_000,
        resolutionNote: 'Trocada',
      }) as unknown,
      patch: { status: 'resolved', resolutionCostCents: 15_000, resolutionNote: 'Trocada' },
    });
  });

  it('resolve chamado em andamento', () => {
    expect(
      resolveTicket(aTicket({ status: 'in_progress' }), { costCents: null, note: null }, NOW).ok,
    ).toBe(true);
  });

  it.each([
    [aTicket({ status: 'resolved' }), 'invalid_transition'],
    [DELETED, 'ticket_deleted'],
  ] as const)('recusa %#', (ticket, code) => {
    expect(resolveTicket(ticket, { costCents: null, note: null }, NOW)).toEqual({
      ok: false,
      error: code,
    });
  });
});

describe('reopenTicket', () => {
  it('volta para aberto e limpa a resolução', () => {
    const resolved = aTicket({
      status: 'resolved',
      resolvedAt: NOW,
      resolutionCostCents: 100,
      resolutionNote: 'ok',
    });
    const result = reopenTicket(resolved, NOW);
    expect(result.ok && result.value).toEqual({
      ticket: {
        ...resolved,
        status: 'open',
        resolvedAt: null,
        resolutionCostCents: null,
        resolutionNote: null,
        updatedAt: NOW,
      },
      patch: { status: 'open' },
    });
  });

  it.each([
    [aTicket({ status: 'open' }), 'invalid_transition'],
    [aTicket({ status: 'in_progress' }), 'invalid_transition'],
    [DELETED, 'ticket_deleted'],
  ] as const)('recusa %#', (ticket, code) => {
    expect(reopenTicket(ticket, NOW)).toEqual({ ok: false, error: code });
  });
});

describe('deleteTicket e restoreTicket', () => {
  it('marca a exclusão e desfaz', () => {
    const deleted = deleteTicket(aTicket(), NOW);
    expect(deleted.ok && deleted.value.deletedAt).toBe(NOW);
    if (deleted.ok) expect(restoreTicket(deleted.value, NOW).deletedAt).toBeNull();
  });

  it('não exclui chamado em andamento nem já excluído', () => {
    expect(deleteTicket(aTicket({ status: 'in_progress' }), NOW)).toEqual({
      ok: false,
      error: 'ticket_in_progress',
    });
    expect(deleteTicket(DELETED, NOW)).toEqual({ ok: false, error: 'ticket_deleted' });
  });
});
