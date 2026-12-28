import { useQuery } from '@tanstack/react-query';

import type { TicketCategory } from '@contracts/ticket.ts';
import { useUserSession } from '@/setup/session-context';
import { valueOrThrow } from '@/utils/result';

// Pedidos dependem do servidor. Sem internet o serviço responde "offline", e a tela mostra o
// erro com "Tentar de novo".

export const orderKeys = {
  all: ['orders'] as const,
  professionals: (category: TicketCategory) =>
    [...orderKeys.all, 'professionals', category] as const,
  active: (ticketId: string) => [...orderKeys.all, 'active', ticketId] as const,
};

const FIVE_MINUTES = 5 * 60_000;

export function useProfessionals(category: TicketCategory) {
  const { orders } = useUserSession();
  return useQuery({
    queryKey: orderKeys.professionals(category),
    queryFn: async () => valueOrThrow(await orders.listProfessionals(category)),
    staleTime: FIVE_MINUTES,
    retry: false,
  });
}

export function useActiveOrder(ticketId: string) {
  const { orders } = useUserSession();
  return useQuery({
    queryKey: orderKeys.active(ticketId),
    queryFn: async () => valueOrThrow(await orders.activeOrder(ticketId)),
    staleTime: 0,
    retry: false,
  });
}
