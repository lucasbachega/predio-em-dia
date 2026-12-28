import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';

import { useFeedback } from '@/components';
import type { AppError } from '@/modules/core/errors';
import { devLogger } from '@/modules/core/logger';
import { ServiceError, valueOrThrow } from '@/utils/result';

import { ticketErrorMessage, UNEXPECTED_SAVE_ERROR } from '../messages';
import type { ResolutionValues, TicketFormValues } from '../model/schema';
import type { Ticket, TicketId } from '../model/ticket';

import { ticketKeys } from './keys';
import { putTicket } from './queries';
import { useTicketService, useTicketSync } from './TicketsProvider';

// Escritas de chamado gravam no celular e funcionam sem internet: quem envia é a fila offline.
// Cada uma põe o chamado salvo no cache para a tela mudar na hora, e avisa só quando dá errado.

function saveErrorMessage(error: Error): string {
  return error instanceof ServiceError
    ? ticketErrorMessage(error.reason as AppError)
    : UNEXPECTED_SAVE_ERROR;
}

function useShowSaveError() {
  const feedback = useFeedback();
  return (error: Error) => {
    // Regra violada (ex.: reabrir um chamado aberto) é esperada; o resto é bug e vai para o log.
    if (!(error instanceof ServiceError)) devLogger.error('Falha ao salvar chamado', error);
    feedback.show({ message: saveErrorMessage(error), tone: 'error' });
  };
}

function useShowSavedTicket() {
  const queryClient = useQueryClient();
  return (ticket: Ticket) => {
    putTicket(queryClient, ticket);
  };
}

export function useCreateTicket() {
  const ticketService = useTicketService();
  const showSavedTicket = useShowSavedTicket();
  const showSaveError = useShowSaveError();
  return useMutation({
    mutationKey: ticketKeys.writes(),
    mutationFn: (values: TicketFormValues) => ticketService.create(values),
    onSuccess: showSavedTicket,
    onError: showSaveError,
  });
}

export function useUpdateTicket(ticketId: TicketId) {
  const ticketService = useTicketService();
  const showSavedTicket = useShowSavedTicket();
  const showSaveError = useShowSaveError();
  return useMutation({
    mutationKey: ticketKeys.writes(ticketId),
    mutationFn: async (values: TicketFormValues) =>
      valueOrThrow(await ticketService.update(ticketId, values)),
    onSuccess: showSavedTicket,
    onError: showSaveError,
  });
}

export function useResolveTicket(ticketId: TicketId) {
  const ticketService = useTicketService();
  const showSavedTicket = useShowSavedTicket();
  const showSaveError = useShowSaveError();
  return useMutation({
    mutationKey: ticketKeys.writes(ticketId),
    mutationFn: async (resolution: ResolutionValues) =>
      valueOrThrow(await ticketService.resolve(ticketId, resolution)),
    onSuccess: showSavedTicket,
    onError: showSaveError,
  });
}

export function useReopenTicket(ticketId: TicketId) {
  const ticketService = useTicketService();
  const showSavedTicket = useShowSavedTicket();
  const showSaveError = useShowSaveError();
  return useMutation({
    mutationKey: ticketKeys.writes(ticketId),
    mutationFn: async () => valueOrThrow(await ticketService.reopen(ticketId)),
    onSuccess: showSavedTicket,
    onError: showSaveError,
  });
}

export function useRemoveTicket(ticketId: TicketId) {
  const ticketService = useTicketService();
  const showSavedTicket = useShowSavedTicket();
  const showSaveError = useShowSaveError();
  return useMutation({
    mutationKey: ticketKeys.writes(ticketId),
    mutationFn: async () => valueOrThrow(await ticketService.remove(ticketId)),
    onSuccess: showSavedTicket,
    onError: showSaveError,
  });
}

// "Desfazer" é tocado depois que a tela do chamado já fechou; por isso é uma função comum,
// e não um useMutation preso à tela.
export function useRestoreTicket() {
  const ticketService = useTicketService();
  const showSavedTicket = useShowSavedTicket();
  const showSaveError = useShowSaveError();
  return async (ticketId: TicketId): Promise<void> => {
    const result = await ticketService.restore(ticketId);
    if (result.ok) showSavedTicket(result.value);
    else showSaveError(new ServiceError(result.error));
  };
}

export function useRetrySync(ticketId: TicketId) {
  const ticketSync = useTicketSync();
  return useMutation({
    mutationKey: ticketKeys.writes(ticketId),
    mutationFn: () => ticketSync.retry(ticketId),
  });
}

export function useDiscardChange(ticketId: TicketId) {
  const ticketSync = useTicketSync();
  const feedback = useFeedback();
  return useMutation({
    mutationKey: ticketKeys.writes(ticketId),
    mutationFn: async () => {
      valueOrThrow(await ticketSync.discard(ticketId));
    },
    onSuccess: () => {
      feedback.show({ message: 'Alteração descartada', tone: 'success' });
    },
    onError: (error) => {
      const offline = error instanceof ServiceError && error.reason === 'offline';
      feedback.show({
        message: offline
          ? 'Sem internet. Conecte-se para descartar a alteração.'
          : 'Não foi possível completar agora. Tente de novo.',
        tone: 'error',
      });
    },
  });
}

// Puxar a lista para baixo: envia o que estiver na fila e traz as mudanças do servidor.
export function useRefreshTickets() {
  const ticketSync = useTicketSync();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: [...ticketKeys.all, 'refresh'],
    mutationFn: async () => {
      await ticketSync.refresh();
      await queryClient.invalidateQueries({ queryKey: ticketKeys.list() });
    },
  });
}

export function useIsSavingTicket(ticketId: TicketId): boolean {
  return useIsMutating({ mutationKey: ticketKeys.writes(ticketId) }) > 0;
}
