import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useFeedback } from '@/components';
import { devLogger } from '@/modules/core/logger';
import { ServiceError, valueOrThrow } from '@/utils/result';

import { orderErrorMessage } from '../messages';
import type { OrderId } from '../model/order';
import type { RequestServiceInput } from '../services/ports';

import { orderKeys } from './keys';
import { useOrderService } from './OrdersProvider';

// Pedidos dependem do servidor: a tela só muda depois da resposta.

function useShowOrderError(logMessage: string) {
  const feedback = useFeedback();
  return (error: Error) => {
    // Motivo conhecido (ex.: "offline") é esperado; o resto é bug e vai para o log.
    if (!(error instanceof ServiceError)) devLogger.error(logMessage, error);
    feedback.show({ message: orderErrorMessage(error), tone: 'error' });
  };
}

export function useRequestService(ticketId: string) {
  const orderService = useOrderService();
  const queryClient = useQueryClient();
  const showError = useShowOrderError('Falha ao pedir profissional');
  return useMutation({
    mutationFn: async (request: RequestServiceInput) =>
      valueOrThrow(await orderService.requestService(request)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orderKeys.active(ticketId) }),
    onError: showError,
  });
}

export function useCancelOrder(ticketId: string) {
  const orderService = useOrderService();
  const queryClient = useQueryClient();
  const showError = useShowOrderError('Falha ao cancelar pedido');
  return useMutation({
    mutationFn: async (orderId: OrderId) => {
      valueOrThrow(await orderService.cancel(orderId));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orderKeys.active(ticketId) }),
    onError: showError,
  });
}
