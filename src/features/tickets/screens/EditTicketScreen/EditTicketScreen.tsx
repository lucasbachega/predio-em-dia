import { OfflineBanner, Screen, ScreenState, type ScreenStatus } from '@/components';
import { useIsOnline } from '@/modules/connectivity/ConnectivityProvider';

import { TicketForm } from '../../components/TicketForm';
import { useTicket } from '../../hooks/TicketsProvider';
import { useUpdateTicket } from '../../hooks/useTicketActions';
import type { TicketFormValues, TicketId } from '../../model';

export interface EditTicketScreenProps {
  readonly id: TicketId;
  readonly onDone: () => void;
}

export function EditTicketScreen({ id, onDone }: EditTicketScreenProps): React.JSX.Element {
  const online = useIsOnline();
  const query = useTicket(id);
  const update = useUpdateTicket(id);
  const ticket = query.data?.ticket ?? null;

  const save = (values: TicketFormValues) =>
    update.mutateAsync(values).then(onDone, () => undefined);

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
