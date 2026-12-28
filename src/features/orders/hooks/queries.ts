import { useQuery } from '@tanstack/react-query';

import type { TicketCategory } from '@contracts/ticket.ts';

import { valueOrThrow } from '@/utils/result';

import { orderKeys } from './keys';
import { useOrderService } from './OrdersProvider';

const FIVE_MINUTES = 5 * 60_000;

// Sem internet o serviço responde "offline", e a tela mostra o erro com "Tentar de novo".
export function useProfessionals(category: TicketCategory) {
  const orderService = useOrderService();
  return useQuery({
    queryKey: orderKeys.professionals(category),
    queryFn: async () => valueOrThrow(await orderService.listProfessionals(category)),
    staleTime: FIVE_MINUTES,
    retry: false,
  });
}

export function useActiveOrder(ticketId: string) {
  const orderService = useOrderService();
  return useQuery({
    queryKey: orderKeys.active(ticketId),
    queryFn: async () => valueOrThrow(await orderService.activeOrder(ticketId)),
    staleTime: 0,
    retry: false,
  });
}
