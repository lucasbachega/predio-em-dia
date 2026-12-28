import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

import type { ChangeBus } from '@/modules/core/change-bus';
import type { SyncStatus } from '@/modules/offline';

import { TICKET_ENTITY, type TicketService, type TicketSyncControls } from '../../services';
import type { TicketId } from '../../model';

import { ticketKeys, withOptimisticCache } from '../optimistic-service';

interface TicketsContextValue {
  readonly service: TicketService;
  readonly sync: TicketSyncControls;
}

const TicketsContext = createContext<TicketsContextValue | null>(null);

export { ticketKeys };

// Dados locais: só mudam quando o serviço (ou a fila) avisa, e nunca dependem da rede.
const LOCAL_QUERY = { staleTime: Infinity, networkMode: 'always', retry: false } as const;

export function TicketsProvider({
  service,
  sync,
  changes,
  children,
}: {
  readonly service: TicketService;
  readonly sync: TicketSyncControls;
  readonly changes: ChangeBus;
  readonly children: ReactNode;
}): React.JSX.Element {
  const queryClient = useQueryClient();
  const optimistic = useMemo(
    () => withOptimisticCache(service, queryClient),
    [service, queryClient],
  );

  useEffect(
    () =>
      changes.subscribe(TICKET_ENTITY, () => {
        void queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      }),
    [changes, queryClient],
  );

  return (
    <TicketsContext.Provider value={{ service: optimistic, sync }}>
      {children}
    </TicketsContext.Provider>
  );
}

function useTicketsContext(): TicketsContextValue {
  const value = useContext(TicketsContext);
  if (value === null) throw new Error('As telas de chamados precisam de um TicketsProvider');
  return value;
}

export function useTicketService(): TicketService {
  return useTicketsContext().service;
}

export function useTicketSync(): TicketSyncControls {
  return useTicketsContext().sync;
}

export function useSyncStatus(): SyncStatus {
  const sync = useTicketSync();
  return useSyncExternalStore(sync.subscribe, sync.getStatus);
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
