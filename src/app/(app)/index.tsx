import { useRouter } from 'expo-router';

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
    />
  );
}
