import { useLocalSearchParams, useRouter } from 'expo-router';

import { ProfessionalsScreen } from '@/features/orders';
import type { TicketId } from '@/features/tickets';

export default function ProfessionalsRoute(): React.JSX.Element {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ProfessionalsScreen
      ticketId={id as TicketId}
      onSelect={(professionalId) => {
        router.push({ pathname: '/tickets/[id]/request', params: { id, professionalId } });
      }}
    />
  );
}
