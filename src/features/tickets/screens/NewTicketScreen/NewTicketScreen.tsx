import { OfflineBanner, Screen } from '@/components';
import { useIsOnline } from '@/modules/connectivity/ConnectivityProvider';

import { TicketForm } from '../../components/TicketForm';
import { useCreateTicket } from '../../hooks/useTicketActions';
import type { TicketFormValues } from '../../model';

export function NewTicketScreen({ onDone }: { readonly onDone: () => void }): React.JSX.Element {
  const online = useIsOnline();
  const create = useCreateTicket();

  // O erro já vira aviso no hook; aqui só segue em frente quando deu certo.
  const submit = (values: TicketFormValues) =>
    create.mutateAsync(values).then(onDone, () => undefined);

  return (
    <Screen scrollable banner={<OfflineBanner visible={!online} />}>
      <TicketForm defaultValues={{}} submitLabel="Salvar chamado" onSubmit={submit} />
    </Screen>
  );
}
