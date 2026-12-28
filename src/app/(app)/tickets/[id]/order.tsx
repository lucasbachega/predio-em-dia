import { useLocalSearchParams, useRouter } from 'expo-router';

import { OrderSummaryScreen } from '@/features/orders';
import type { TicketId } from '@/features/tickets';

export default function OrderSummaryRoute(): React.JSX.Element {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  return <OrderSummaryScreen ticketId={id as TicketId} onCancelled={router.back} />;
}
