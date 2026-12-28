import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';

import { useFeedback } from '@/components';
import { devLogger } from '@/lib/logger';
import { useUserSession } from '@/setup/session-context';
import { ServiceError, success, valueOrThrow } from '@/utils/result';

import type { TicketResult, TicketService } from '../data/service';
import { TICKET_ENTITY } from '../data/sync';
import { discardErrorMessage, DISCARDED, ticketErrorMessage } from '../messages';
import type { ResolutionValues, TicketFormValues } from '../model/schema';
import type { TicketId } from '../model/ticket';
import { putTicket, ticketKeys } from './queries';

// Escritas de chamado gravam no celular e funcionam sem internet: quem envia é a fila offline.
// Cada uma põe o chamado salvo no cache para a tela mudar na hora, e avisa só quando dá errado.

function useShowSaveError() {
  const feedback = useFeedback();
  return (error: Error) => {
    // Regra violada (ex.: reabrir um chamado aberto) é esperada; o resto é bug e vai para o log.
    if (!(error instanceof ServiceError)) devLogger.error('Falha ao salvar chamado', error);
    feedback.show({ message: ticketErrorMessage(error), tone: 'error' });
  };
}

// Toda escrita de chamado: grava no celular, põe o resultado no cache e só avisa se der errado.
function useTicketWrite<Input = void>(
  ticketId: TicketId | undefined,
  write: (tickets: TicketService, input: Input) => Promise<TicketResult>,
) {
  const { tickets } = useUserSession();
  const queryClient = useQueryClient();
  const showSaveError = useShowSaveError();
  return useMutation({
    mutationKey: ticketKeys.writes(ticketId),
    mutationFn: async (input: Input) => valueOrThrow(await write(tickets, input)),
    onSuccess: (ticket) => {
      putTicket(queryClient, ticket);
    },
    onError: showSaveError,
  });
}

export function useCreateTicket() {
  return useTicketWrite(undefined, async (tickets, values: TicketFormValues) =>
    success(await tickets.create(values)),
  );
}

export function useUpdateTicket(ticketId: TicketId) {
  return useTicketWrite(ticketId, (tickets, values: TicketFormValues) =>
    tickets.update(ticketId, values),
  );
}

export function useResolveTicket(ticketId: TicketId) {
  return useTicketWrite(ticketId, (tickets, resolution: ResolutionValues) =>
    tickets.resolve(ticketId, resolution),
  );
}

export function useReopenTicket(ticketId: TicketId) {
  return useTicketWrite(ticketId, (tickets) => tickets.reopen(ticketId));
}

export function useRemoveTicket(ticketId: TicketId) {
  return useTicketWrite(ticketId, (tickets) => tickets.remove(ticketId));
}

// "Desfazer" é tocado depois que a tela do chamado já fechou; por isso é uma função comum,
// e não um useMutation preso à tela.
export function useRestoreTicket() {
  const { tickets } = useUserSession();
  const queryClient = useQueryClient();
  const showSaveError = useShowSaveError();
  return async (ticketId: TicketId): Promise<void> => {
    const result = await tickets.restore(ticketId);
    if (result.ok) putTicket(queryClient, result.value);
    else showSaveError(new ServiceError(result.error));
  };
}

export function useIsSavingTicket(ticketId: TicketId): boolean {
  return useIsMutating({ mutationKey: ticketKeys.writes(ticketId) }) > 0;
}

// --- Fila offline --------------------------------------------------------------------------------

export function useRetrySync(ticketId: TicketId) {
  const { sync } = useUserSession();
  return useMutation({
    mutationKey: ticketKeys.writes(ticketId),
    mutationFn: () => sync.retry(TICKET_ENTITY, ticketId),
  });
}

export function useDiscardChange(ticketId: TicketId) {
  const { sync } = useUserSession();
  const feedback = useFeedback();
  return useMutation({
    mutationKey: ticketKeys.writes(ticketId),
    mutationFn: async () => {
      valueOrThrow(await sync.discard(TICKET_ENTITY, ticketId));
    },
    onSuccess: () => {
      feedback.show({ message: DISCARDED, tone: 'success' });
    },
    onError: (error) => {
      feedback.show({ message: discardErrorMessage(error), tone: 'error' });
    },
  });
}

// Puxar a lista para baixo: envia o que estiver na fila e traz as mudanças do servidor.
export function useRefreshTickets() {
  const { sync } = useUserSession();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: [...ticketKeys.all, 'refresh'],
    mutationFn: async () => {
      await sync.syncNow({ pull: true });
      await queryClient.invalidateQueries({ queryKey: ticketKeys.list() });
    },
  });
}
