import { useQuery, type QueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

import type { SyncStatus } from '@/modules/offline';

import type { Ticket, TicketId } from '../model/ticket';
import type { TicketDetailView, TicketView } from '../services/ticket-store';

import { ticketKeys } from './keys';
import { useTicketService, useTicketSync } from './TicketsProvider';

// Dados locais: só mudam quando uma escrita ou a fila avisa, e nunca dependem da rede.
const LOCAL_QUERY = { staleTime: Infinity, networkMode: 'always', retry: false } as const;

export function useTicketList() {
  const service = useTicketService();
  return useQuery({ queryKey: ticketKeys.list(), queryFn: service.list, ...LOCAL_QUERY });
}

export function useTicket(id: TicketId) {
  const service = useTicketService();
  return useQuery({
    queryKey: ticketKeys.detail(id),
    queryFn: () => service.get(id),
    ...LOCAL_QUERY,
  });
}

// Estado da fila (enviando, sem internet, com erro): vem do engine, não de uma consulta.
export function useSyncStatus(): SyncStatus {
  const sync = useTicketSync();
  return useSyncExternalStore(sync.subscribe, sync.getStatus);
}

// Atualização otimista: o resultado da escrita local entra no cache na hora, e a releitura do
// SQLite que o ChangeBus dispara logo depois confirma (ou corrige) o que está na tela.
export function putTicket(queryClient: QueryClient, ticket: Ticket): void {
  queryClient.setQueryData<readonly TicketView[]>(ticketKeys.list(), (views) => {
    if (views === undefined) return views;
    const rest = views.filter((view) => view.ticket.id !== ticket.id);
    return ticket.deletedAt === null ? [{ ticket, sync: 'pending' }, ...rest] : rest;
  });
  // O detalhe sempre recebe a versão nova. Sem isso, um chamado excluído e depois restaurado
  // continuaria em cache como "não encontrado" até a próxima releitura.
  queryClient.setQueryData<TicketDetailView | null>(
    ticketKeys.detail(ticket.id),
    ticket.deletedAt === null ? { ticket, sync: 'pending', syncError: null } : null,
  );
}
