import type { QueryClient } from '@tanstack/react-query';

import type { Ticket } from '../model';
import type { TicketDetailView, TicketView } from '../services';

export const ticketKeys = {
  all: ['tickets'] as const,
  list: () => [...ticketKeys.all, 'list'] as const,
  detail: (id: Ticket['id']) => [...ticketKeys.all, 'detail', id] as const,
  // Escritas de um chamado: a tela usa para saber se há uma em andamento.
  writes: (id?: Ticket['id']) =>
    id === undefined
      ? ([...ticketKeys.all, 'write'] as const)
      : ([...ticketKeys.all, 'write', id] as const),
};

// Atualização otimista: o resultado da escrita local entra no cache na hora, e a releitura do
// SQLite que o ChangeBus dispara logo depois confirma (ou corrige) o que está na tela.
export function putTicket(queryClient: QueryClient, ticket: Ticket): void {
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
