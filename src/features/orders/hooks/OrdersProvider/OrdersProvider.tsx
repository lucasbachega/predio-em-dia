import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, type ReactNode } from 'react';

import type { TicketCategory } from '@contracts/ticket.ts';

import type { Result } from '@/modules/core/result';

import { useFeedback } from '@/components';
import { devLogger } from '@/modules/core/logger';

import type { OrderId } from '../../model';
import type { OrderError, OrderService, RequestServiceInput } from '../../services';

import { OrderQueryError, queryErrorMessage } from '../../messages';

const OrdersContext = createContext<OrderService | null>(null);

const orderKeys = {
  all: ['orders'] as const,
  professionals: (category: TicketCategory) =>
    [...orderKeys.all, 'professionals', category] as const,
  active: (ticketId: string) => [...orderKeys.all, 'active', ticketId] as const,
};

async function unwrap<T>(work: Promise<Result<T, OrderError>>): Promise<T> {
  const result = await work;
  if (!result.ok) throw new OrderQueryError(result.error);
  return result.value;
}

export function OrdersProvider({
  service,
  children,
}: {
  readonly service: OrderService;
  readonly children: ReactNode;
}): React.JSX.Element {
  return <OrdersContext.Provider value={service}>{children}</OrdersContext.Provider>;
}

export function useOrderService(): OrderService {
  const service = useContext(OrdersContext);
  if (service === null) throw new Error('As telas de pedido precisam de um OrdersProvider');
  return service;
}

// O serviço já checa a rede e devolve "offline"; o Query não precisa pausar sozinho.
export function useProfessionals(category: TicketCategory) {
  const service = useOrderService();
  return useQuery({
    queryKey: orderKeys.professionals(category),
    queryFn: () => unwrap(service.listProfessionals(category)),
    staleTime: 5 * 60_000,
    retry: false,
    networkMode: 'always',
  });
}

export function useActiveOrder(ticketId: string) {
  const service = useOrderService();
  return useQuery({
    queryKey: orderKeys.active(ticketId),
    queryFn: () => unwrap(service.activeOrder(ticketId)),
    staleTime: 0,
    retry: false,
    networkMode: 'always',
  });
}

// Escritas do pedido: dependem do servidor, então o resultado só aparece depois da resposta.
// networkMode "always": o serviço já responde "offline" sem rede, e a tela mostra a mensagem.
function useOrderWrite<TVars, TData>(
  ticketId: string,
  write: (service: OrderService, vars: TVars) => Promise<Result<TData, OrderError>>,
  logLabel: string,
) {
  const service = useOrderService();
  const queryClient = useQueryClient();
  const feedback = useFeedback();
  return useMutation({
    networkMode: 'always',
    mutationFn: (vars: TVars) => unwrap(write(service, vars)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orderKeys.active(ticketId) }),
    onError: (error) => {
      if (!(error instanceof OrderQueryError)) devLogger.error(logLabel, error);
      feedback.show({ message: queryErrorMessage(error), tone: 'error' });
    },
  });
}

export function useRequestService(ticketId: string) {
  return useOrderWrite(
    ticketId,
    (service, input: RequestServiceInput) => service.requestService(input),
    'Falha ao pedir profissional',
  );
}

export function useCancelOrder(ticketId: string) {
  return useOrderWrite(
    ticketId,
    (service, orderId: OrderId) => service.cancel(orderId),
    'Falha ao cancelar pedido',
  );
}
