import { OfflineBanner, Screen, ScreenState, screenStatus } from '@/components';
import { useIsOnline } from '@/modules/connectivity';

import { TicketForm } from '../components/TicketForm';
import { useTicket } from '../hooks/queries';
import { useUpdateTicket } from '../hooks/mutations';
import type { TicketFormValues } from '../model/schema';
import type { TicketId } from '../model/ticket';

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

  const status = screenStatus({ isPending: query.isPending, isError: ticket === null });

  return (
    <Screen scrollable banner={<OfflineBanner visible={!online} />}>
      <ScreenState
        status={status}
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
