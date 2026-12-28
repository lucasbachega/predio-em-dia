import { useQuery, type QueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

import type { SyncStatus } from '@/lib/offline';
import { useUserSession } from '@/setup/session-context';

import type { TicketDetailView, TicketView } from '../data/service';
import type { Ticket, TicketId } from '../model/ticket';

// Leitura de chamados pelas telas, pelo TanStack Query. Os dados são locais (SQLite): funcionam
// sem internet e só mudam quando uma escrita ou a fila avisa (ver UserSessionProvider).

export const ticketKeys = {
  all: ['tickets'] as const,
  list: () => [...ticketKeys.all, 'list'] as const,
  detail: (id: TicketId) => [...ticketKeys.all, 'detail', id] as const,
  // Escritas de um chamado: a tela usa para saber se há uma em andamento.
  writes: (id?: TicketId) =>
    id === undefined
      ? ([...ticketKeys.all, 'write'] as const)
      : ([...ticketKeys.all, 'write', id] as const),
};

const LOCAL_QUERY = { staleTime: Infinity, networkMode: 'always', retry: false } as const;

export function useTicketList() {
  const { tickets } = useUserSession();
  return useQuery({ queryKey: ticketKeys.list(), queryFn: tickets.list, ...LOCAL_QUERY });
}

export function useTicket(id: TicketId) {
  const { tickets } = useUserSession();
  return useQuery({
    queryKey: ticketKeys.detail(id),
    queryFn: () => tickets.get(id),
    ...LOCAL_QUERY,
  });
}

// Estado da fila (enviando, sem internet, com erro): vem direto do engine, não de uma consulta.
export function useSyncStatus(): SyncStatus {
  const { sync } = useUserSession();
  return useSyncExternalStore(sync.subscribe, sync.getStatus);
}

// Atualização otimista: o resultado da escrita local entra no cache na hora, e a releitura do
// SQLite que vem logo depois confirma (ou corrige) o que está na tela.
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
