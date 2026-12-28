import type { QueryClient } from '@tanstack/react-query';

import type { TicketDetailView, TicketResult, TicketService, TicketView } from '../application';
import type { Ticket } from '../domain';

export const ticketKeys = {
  all: ['tickets'] as const,
  list: () => [...ticketKeys.all, 'list'] as const,
  detail: (id: Ticket['id']) => [...ticketKeys.all, 'detail', id] as const,
};

// Escreve o resultado no cache na mesma hora: a tela seguinte já abre com o dado novo, sem
// esperar a releitura do SQLite que o ChangeBus dispara logo depois (e que corrige o cache se preciso).
function put(queryClient: QueryClient, ticket: Ticket): void {
  queryClient.setQueryData<readonly TicketView[]>(ticketKeys.list(), (views) => {
    if (views === undefined) return views;
    const rest = views.filter((view) => view.ticket.id !== ticket.id);
    return ticket.deletedAt === null ? [{ ticket, sync: 'pending' }, ...rest] : rest;
  });
  if (ticket.deletedAt !== null) return;
  queryClient.setQueryData<TicketDetailView | null>(ticketKeys.detail(ticket.id), (view) =>
    view ? { ...view, ticket, sync: 'pending', syncError: null } : view,
  );
}

export function withOptimisticCache(
  service: TicketService,
  queryClient: QueryClient,
): TicketService {
  const after = async (result: Promise<TicketResult>): Promise<TicketResult> => {
    const value = await result;
    if (value.ok) put(queryClient, value.value);
    return value;
  };

  return {
    ...service,
    async create(values) {
      const ticket = await service.create(values);
      put(queryClient, ticket);
      return ticket;
    },
    update: (id, values) => after(service.update(id, values)),
    resolve: (id, resolution) => after(service.resolve(id, resolution)),
    reopen: (id) => after(service.reopen(id)),
    remove: (id) => after(service.remove(id)),
    restore: (id) => after(service.restore(id)),
  };
}
