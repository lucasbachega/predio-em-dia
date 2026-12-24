import { useIsOnline } from '@/core/ConnectivityProvider';
import { devLogger } from '@/core/logger';
import { OfflineBanner, Screen, ScreenState, useFeedback, type ScreenStatus } from '@/ui';

import type { TicketFormValues, TicketId } from '../domain';

import { ticketErrorMessage, UNEXPECTED_SAVE_ERROR } from './messages';
import { TicketForm } from './TicketForm';
import { useTicket, useTicketService } from './TicketsProvider';

export interface EditTicketScreenProps {
  readonly id: TicketId;
  readonly onDone: () => void;
}

export function EditTicketScreen({ id, onDone }: EditTicketScreenProps): React.JSX.Element {
  const service = useTicketService();
  const feedback = useFeedback();
  const online = useIsOnline();
  const query = useTicket(id);
  const ticket = query.data?.ticket ?? null;

  const save = async (values: TicketFormValues) => {
    try {
      const result = await service.update(id, values);
      if (!result.ok) {
        feedback.show({ message: ticketErrorMessage(result.error), tone: 'error' });
        return;
      }
      feedback.show({ message: 'Alterações salvas', tone: 'success' });
      onDone();
    } catch (error) {
      devLogger.error('Falha ao editar chamado', error);
      feedback.show({ message: UNEXPECTED_SAVE_ERROR, tone: 'error' });
    }
  };

  const status: ScreenStatus = query.isPending ? 'loading' : ticket === null ? 'error' : 'ready';

  return (
    <Screen scrollable banner={<OfflineBanner visible={!online} />}>
      <ScreenState
        status={status}
        empty={{ title: '' }}
        error={{ title: 'Chamado não encontrado', message: 'Ele pode ter sido excluído.' }}
      >
        {ticket === null ? null : (
          <TicketForm
            defaultValues={{
              title: ticket.title,
              description: ticket.description ?? '',
              location: ticket.location,
              category: ticket.category,
              urgency: ticket.urgency,
            }}
            submitLabel="Salvar alterações"
            onSubmit={save}
          />
        )}
      </ScreenState>
    </Screen>
  );
}
