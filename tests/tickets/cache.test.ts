import { aTicket } from '@tests/factories/ticket';

import type { TicketDetailView, TicketView } from '@/features/tickets/services/ticket-store';

import { ticketKeys } from '@/features/tickets/hooks/keys';
import { putTicket } from '@/features/tickets/hooks/queries';
import { createTestQueryClient } from '@tests/support/query-client';

function setup() {
  // gcTime infinito: sem o timer de coleta, o Jest termina sem esperar 5 minutos.
  const queryClient = createTestQueryClient();
  queryClient.setQueryData<readonly TicketView[]>(ticketKeys.list(), []);
  const list = () => queryClient.getQueryData<readonly TicketView[]>(ticketKeys.list()) ?? [];
  return { queryClient, list };
}

describe('putTicket', () => {
  it('um chamado novo entra no topo da lista como pendente', () => {
    const { queryClient, list } = setup();
    const ticket = aTicket();

    putTicket(queryClient, ticket);

    expect(list()).toEqual([{ ticket, sync: 'pending' }]);
  });

  it('substitui a versão anterior na lista e no detalhe, limpando o erro de envio', () => {
    const { queryClient, list } = setup();
    const before = aTicket();
    queryClient.setQueryData<TicketDetailView>(ticketKeys.detail(before.id), {
      ticket: before,
      sync: 'failed',
      syncError: 'invalid_transition',
    });
    putTicket(queryClient, before);

    const after = { ...before, status: 'resolved' as const };
    putTicket(queryClient, after);

    expect(list()).toEqual([{ ticket: after, sync: 'pending' }]);
    expect(queryClient.getQueryData(ticketKeys.detail(before.id))).toEqual({
      ticket: after,
      sync: 'pending',
      syncError: null,
    });
  });

  it('um chamado excluído sai da lista', () => {
    const { queryClient, list } = setup();
    const ticket = aTicket();
    putTicket(queryClient, ticket);

    putTicket(queryClient, { ...ticket, deletedAt: '2026-12-28T12:00:00.000Z' });

    expect(list()).toEqual([]);
  });

  it('excluir e restaurar devolve o chamado também ao detalhe em cache', () => {
    const { queryClient } = setup();
    const ticket = aTicket();
    putTicket(queryClient, { ...ticket, deletedAt: '2026-12-28T12:00:00.000Z' });
    expect(queryClient.getQueryData(ticketKeys.detail(ticket.id))).toBeNull();

    putTicket(queryClient, ticket);

    expect(queryClient.getQueryData(ticketKeys.detail(ticket.id))).toEqual({
      ticket,
      sync: 'pending',
      syncError: null,
    });
  });

  it('sem lista em cache não cria uma', () => {
    const queryClient = createTestQueryClient();
    putTicket(queryClient, aTicket());
    expect(queryClient.getQueryData(ticketKeys.list())).toBeUndefined();
  });
});
