import { useIsOnline } from '@/core/ConnectivityProvider';
import { SignOutButton, useSession } from '@/features/auth';
import { EmptyState, OfflineBanner, Screen } from '@/ui';

// Provisória até a Etapa 4, quando entra a lista de chamados.
export default function TicketsHome(): React.JSX.Element {
  const session = useSession();
  const online = useIsOnline();

  return (
    <Screen banner={<OfflineBanner visible={!online} />} footer={<SignOutButton />}>
      <EmptyState title={`Olá, ${session.email}`} message="A lista de chamados chega na Etapa 4." />
    </Screen>
  );
}
