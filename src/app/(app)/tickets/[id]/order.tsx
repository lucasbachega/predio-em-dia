import { useLocalSearchParams, useRouter } from 'expo-router';

import { OrderSummaryScreen } from '@/features/orders';
import { TicketLoader, type TicketId } from '@/features/tickets';

export default function OrderSummaryRoute(): React.JSX.Element {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <TicketLoader id={id as TicketId}>
      {(ticket) => <OrderSummaryScreen ticket={ticket} onCancelled={router.back} />}
    </TicketLoader>
  );
}
