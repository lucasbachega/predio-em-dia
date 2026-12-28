import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useFeedback } from '@/components';
import { devLogger } from '@/modules/core/logger';
import type { Result } from '@/modules/core/result';

import { OrderQueryError, queryErrorMessage } from '../messages';
import type { OrderId } from '../model';
import type { OrderError, OrderService, RequestServiceInput } from '../services';

import { orderKeys } from './keys';
import { useOrderService } from './OrdersProvider';
import { unwrap } from './unwrap';

// Escritas do pedido: dependem do servidor, então o resultado só aparece depois da resposta.
function useOrderWrite<TVars, TData>(
  ticketId: string,
  write: (service: OrderService, vars: TVars) => Promise<Result<TData, OrderError>>,
  logLabel: string,
) {
  const service = useOrderService();
  const queryClient = useQueryClient();
  const feedback = useFeedback();
  return useMutation({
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
