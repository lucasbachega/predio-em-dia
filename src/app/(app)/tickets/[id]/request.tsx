import { useLocalSearchParams, useRouter } from 'expo-router';

import { RequestServiceScreen, type ProfessionalId } from '@/features/orders';
import type { TicketId } from '@/features/tickets';

export default function RequestServiceRoute(): React.JSX.Element {
  const router = useRouter();
  const { id, professionalId } = useLocalSearchParams<{ id: string; professionalId: string }>();
  return (
    <RequestServiceScreen
      ticketId={id as TicketId}
      professionalId={professionalId as ProfessionalId}
      onDone={() => {
        // Volta para o chamado e abre o resumo: "voltar" a partir do resumo leva ao chamado.
        router.dismissTo({ pathname: '/tickets/[id]', params: { id } });
        router.push({ pathname: '/tickets/[id]/order', params: { id } });
      }}
    />
  );
}
