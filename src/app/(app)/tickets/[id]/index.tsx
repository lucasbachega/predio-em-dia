import { useLocalSearchParams, useRouter } from 'expo-router';

import { TicketDetailScreen, type TicketId } from '@/features/tickets';

export default function TicketDetailRoute(): React.JSX.Element {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <TicketDetailScreen
      id={id as TicketId}
      onEdit={() => {
        router.push({ pathname: '/tickets/[id]/edit', params: { id } });
      }}
      onDeleted={router.back}
      onRequestProfessional={() => {
        router.push({ pathname: '/tickets/[id]/professionals', params: { id } });
      }}
      onViewOrder={() => {
        router.push({ pathname: '/tickets/[id]/order', params: { id } });
      }}
    />
  );
}
