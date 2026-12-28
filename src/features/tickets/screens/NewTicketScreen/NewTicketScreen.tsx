import { useIsOnline } from '@/modules/connectivity/ConnectivityProvider';
import { devLogger } from '@/modules/core/logger';
import { OfflineBanner, Screen, useFeedback } from '@/components';

import type { TicketFormValues } from '../../model';

import { UNEXPECTED_SAVE_ERROR } from '../../messages';
import { TicketForm } from '../../components/TicketForm';
import { useTicketService } from '../../hooks/TicketsProvider';

export function NewTicketScreen({ onDone }: { readonly onDone: () => void }): React.JSX.Element {
  const service = useTicketService();
  const feedback = useFeedback();
  const online = useIsOnline();

  const create = async (values: TicketFormValues) => {
    try {
      await service.create(values);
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
