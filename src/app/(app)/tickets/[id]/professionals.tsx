import { useLocalSearchParams, useRouter } from 'expo-router';

import { ProfessionalsScreen } from '@/features/orders';
import { CATEGORY_LABEL, TicketLoader, type TicketId } from '@/features/tickets';

export default function ProfessionalsRoute(): React.JSX.Element {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <TicketLoader id={id as TicketId}>
      {(ticket) => (
        <ProfessionalsScreen
          ticket={ticket}
          categoryLabel={CATEGORY_LABEL[ticket.category]}
          onSelect={(professionalId) => {
            router.push({ pathname: '/tickets/[id]/request', params: { id, professionalId } });
          }}
        />
      )}
    </TicketLoader>
  );
}
