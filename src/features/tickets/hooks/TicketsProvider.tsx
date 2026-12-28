import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, type ReactNode } from 'react';

import type { ChangeBus } from '@/modules/core/change-bus';

import { TICKET_ENTITY, type TicketSyncControls } from '../services/ticket-sync';
import type { TicketService } from '../services/ticket-service';

import { ticketKeys } from './keys';

interface TicketsContextValue {
  readonly service: TicketService;
  readonly sync: TicketSyncControls;
}

const TicketsContext = createContext<TicketsContextValue | null>(null);

// Injeta o serviço e a fila do usuário logado. Os dados ficam no TanStack Query; este contexto só
// diz de onde eles vêm. Quando o banco local muda (escrita ou sync), invalida o cache dos chamados.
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

  useEffect(
    () =>
      changes.subscribe(TICKET_ENTITY, () => {
        void queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      }),
    [changes, queryClient],
  );

  return <TicketsContext.Provider value={{ service, sync }}>{children}</TicketsContext.Provider>;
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
