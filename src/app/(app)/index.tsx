import { useRouter } from 'expo-router';

import { SignOutButton } from '@/features/auth';
import { TicketListScreen } from '@/features/tickets';

export default function TicketsRoute(): React.JSX.Element {
  const router = useRouter();
  return (
    <TicketListScreen
      onOpen={(id) => {
        router.push({ pathname: '/tickets/[id]', params: { id } });
      }}
      onCreate={() => {
        router.push('/tickets/new');
      }}
      headerRight={<SignOutButton appearance="avatar" />}
    />
  );
}
