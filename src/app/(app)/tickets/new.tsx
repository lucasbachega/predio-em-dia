import { useRouter } from 'expo-router';

import { NewTicketScreen } from '@/features/tickets';

export default function NewTicketRoute(): React.JSX.Element {
  const router = useRouter();
  return <NewTicketScreen onDone={router.back} />;
}
