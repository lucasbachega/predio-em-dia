import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useFeedback } from '@/components';
import { devLogger } from '@/lib/logger';
import { useUserSession } from '@/setup/session-context';
import { ServiceError, valueOrThrow } from '@/utils/result';

import { orderErrorMessage } from '../messages';
import type { OrderId, RequestServiceInput } from '../model/order';
import { orderKeys } from './queries';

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
  const { orders } = useUserSession();
  const queryClient = useQueryClient();
  const showError = useShowOrderError('Falha ao pedir profissional');
  return useMutation({
    mutationFn: async (request: RequestServiceInput) =>
      valueOrThrow(await orders.requestService(request)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orderKeys.active(ticketId) }),
    onError: showError,
  });
}

export function useCancelOrder(ticketId: string) {
  const { orders } = useUserSession();
  const queryClient = useQueryClient();
  const showError = useShowOrderError('Falha ao cancelar pedido');
  return useMutation({
    mutationFn: async (orderId: OrderId) => {
      valueOrThrow(await orders.cancel(orderId));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orderKeys.active(ticketId) }),
    onError: showError,
  });
}
