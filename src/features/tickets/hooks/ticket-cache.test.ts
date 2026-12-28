import { QueryClient } from '@tanstack/react-query';

import { aTicket } from '@tests/factories/ticket';

import type { TicketDetailView, TicketView } from '../services';

import { putTicket, ticketKeys } from './ticket-cache';

function setup() {
  // gcTime infinito: sem o timer de coleta, o Jest termina sem esperar 5 minutos.
  const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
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

  it('sem lista em cache não cria uma', () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    putTicket(queryClient, aTicket());
    expect(queryClient.getQueryData(ticketKeys.list())).toBeUndefined();
  });
});
