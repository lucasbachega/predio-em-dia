import type { ReactNode } from 'react';

import { ErrorState, Screen, ScreenState } from '@/components';

import type { Ticket, TicketId } from '../../model';

import { useTicket } from '../../hooks/TicketsProvider';

// Para rotas de outras features que partem de um chamado: carrega e trata "não encontrado".
export function TicketLoader({
  id,
  children,
}: {
  readonly id: TicketId;
  readonly children: (ticket: Ticket) => ReactNode;
}): ReactNode {
  const query = useTicket(id);
  if (query.data) return children(query.data.ticket);
  return (
    <Screen>
      {query.isPending ? (
        <ScreenState status="loading" empty={{ title: '' }}>
          {null}
        </ScreenState>
      ) : (
        <ErrorState title="Chamado não encontrado" message="Ele pode ter sido excluído." />
      )}
    </Screen>
  );
}
