import { useQuery } from '@tanstack/react-query';

import type { TicketCategory } from '@contracts/ticket.ts';

import { orderKeys } from './keys';
import { useOrderService } from './OrdersProvider';
import { unwrap } from '@/utils/result';

// O serviço já checa a rede e devolve "offline"; o Query não precisa pausar sozinho.
export function useProfessionals(category: TicketCategory) {
  const service = useOrderService();
  return useQuery({
    queryKey: orderKeys.professionals(category),
    queryFn: () => unwrap(service.listProfessionals(category)),
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function useActiveOrder(ticketId: string) {
  const service = useOrderService();
  return useQuery({
    queryKey: orderKeys.active(ticketId),
    queryFn: () => unwrap(service.activeOrder(ticketId)),
    staleTime: 0,
    retry: false,
  });
}
