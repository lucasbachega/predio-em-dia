import { useLocalSearchParams, useRouter } from 'expo-router';

import { EditTicketScreen, type TicketId } from '@/features/tickets';

export default function EditTicketRoute(): React.JSX.Element {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditTicketScreen id={id as TicketId} onDone={router.back} />;
}
