import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, type ReactNode } from 'react';

import type { ChangeBus } from '@/core/change-bus';

import { TICKET_ENTITY, type TicketService } from '../application';
import type { TicketId } from '../domain';

const TicketsContext = createContext<TicketService | null>(null);

export const ticketKeys = {
  all: ['tickets'] as const,
  list: () => [...ticketKeys.all, 'list'] as const,
  detail: (id: TicketId) => [...ticketKeys.all, 'detail', id] as const,
};

// Dados locais: só mudam quando o serviço (ou a fila) avisa, e nunca dependem da rede.
const LOCAL_QUERY = { staleTime: Infinity, networkMode: 'always', retry: false } as const;

export function TicketsProvider({
  service,
  changes,
  children,
}: {
  readonly service: TicketService;
  readonly changes: ChangeBus;
  readonly children: ReactNode;
}): React.JSX.Element {
  const queryClient = useQueryClient();

  useEffect(
    () =>
      changes.subscribe(TICKET_ENTITY, () => {
        void queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      }),
    [changes, queryClient],
  );

  return <TicketsContext.Provider value={service}>{children}</TicketsContext.Provider>;
}

export function useTicketService(): TicketService {
  const service = useContext(TicketsContext);
  if (service === null) throw new Error('useTicketService precisa de um TicketsProvider');
  return service;
}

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
