import { useIsOnline } from '@/core/ConnectivityProvider';
import { devLogger } from '@/core/logger';
import { OfflineBanner, Screen, useFeedback } from '@/ui';

import type { TicketFormValues } from '../domain';

import { UNEXPECTED_SAVE_ERROR } from './messages';
import { TicketForm } from './TicketForm';
import { useTicketService } from './TicketsProvider';

export function NewTicketScreen({ onDone }: { readonly onDone: () => void }): React.JSX.Element {
  const service = useTicketService();
  const feedback = useFeedback();
  const online = useIsOnline();

  const create = async (values: TicketFormValues) => {
    try {
      await service.create(values);
      feedback.show({ message: 'Chamado criado', tone: 'success' });
      onDone();
    } catch (error) {
      devLogger.error('Falha ao criar chamado', error);
      feedback.show({ message: UNEXPECTED_SAVE_ERROR, tone: 'error' });
    }
  };

  return (
    <Screen scrollable banner={<OfflineBanner visible={!online} />}>
      <TicketForm defaultValues={{}} submitLabel="Salvar chamado" onSubmit={create} />
    </Screen>
  );
}
