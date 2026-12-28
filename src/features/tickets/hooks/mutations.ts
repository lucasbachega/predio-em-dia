import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';

import { useFeedback } from '@/components';
import type { AppError } from '@/modules/core/errors';
import { devLogger } from '@/modules/core/logger';

import { ticketErrorMessage, UNEXPECTED_SAVE_ERROR } from '../messages';
import type { ResolutionValues, Ticket, TicketFormValues, TicketId } from '../model';
import type { TicketResult, TicketService } from '../services';

import { ticketKeys } from './keys';
import { putTicket } from './queries';
import { useTicketService, useTicketSync } from './TicketsProvider';

// Erro de regra devolvido pelo serviço, para o useMutation tratar como falha.
class TicketActionError extends Error {
  constructor(readonly error: AppError) {
    super(error.kind);
    this.name = 'TicketActionError';
  }
}

function ticketActionMessage(error: unknown): string {
  return error instanceof TicketActionError
    ? ticketErrorMessage(error.error)
    : UNEXPECTED_SAVE_ERROR;
}

async function unwrap(result: Promise<TicketResult>): Promise<Ticket> {
  const value = await result;
  if (!value.ok) throw new TicketActionError(value.error);
  return value.value;
}

// Base de toda escrita de chamado: grava no aparelho, põe no cache e avisa só se der errado.
// networkMode "always": a escrita é local; quem lida com a falta de rede é a fila.
function useTicketWrite<TVars>(
  key: readonly unknown[],
  write: (service: TicketService, vars: TVars) => Promise<Ticket>,
) {
  const service = useTicketService();
  const queryClient = useQueryClient();
  const feedback = useFeedback();
  return useMutation({
    mutationKey: key,
    networkMode: 'always',
    mutationFn: (vars: TVars) => write(service, vars),
    onSuccess: (ticket) => {
      putTicket(queryClient, ticket);
    },
    onError: (error) => {
      if (!(error instanceof TicketActionError)) devLogger.error('Falha ao salvar chamado', error);
      feedback.show({ message: ticketActionMessage(error), tone: 'error' });
    },
  });
}

export function useCreateTicket() {
  return useTicketWrite(ticketKeys.writes(), (service, values: TicketFormValues) =>
    service.create(values),
  );
}

export function useUpdateTicket(id: TicketId) {
  return useTicketWrite(ticketKeys.writes(id), (service, values: TicketFormValues) =>
    unwrap(service.update(id, values)),
  );
}

export function useResolveTicket(id: TicketId) {
  return useTicketWrite(ticketKeys.writes(id), (service, values: ResolutionValues) =>
    unwrap(service.resolve(id, values)),
  );
}

export function useReopenTicket(id: TicketId) {
  return useTicketWrite(ticketKeys.writes(id), (service) => unwrap(service.reopen(id)));
}

export function useRemoveTicket(id: TicketId) {
  return useTicketWrite(ticketKeys.writes(id), (service) => unwrap(service.remove(id)));
}

// "Desfazer" roda depois que a tela do chamado já fechou, então não depende de um observer montado.
export function useRestoreTicket() {
  const service = useTicketService();
  const queryClient = useQueryClient();
  const feedback = useFeedback();
  return async (id: TicketId): Promise<void> => {
    try {
      putTicket(queryClient, await unwrap(service.restore(id)));
    } catch (error) {
      feedback.show({ message: ticketActionMessage(error), tone: 'error' });
    }
  };
}

export function useRetrySync(id: TicketId) {
  const sync = useTicketSync();
  return useMutation({
    mutationKey: ticketKeys.writes(id),
    networkMode: 'always',
    mutationFn: () => sync.retry(id),
  });
}

export function useDiscardChange(id: TicketId) {
  const sync = useTicketSync();
  const feedback = useFeedback();
  return useMutation({
    mutationKey: ticketKeys.writes(id),
    networkMode: 'always',
    mutationFn: async () => {
      const result = await sync.discard(id);
      if (!result.ok) throw new Error(result.error);
    },
    onSuccess: () => {
      feedback.show({ message: 'Alteração descartada', tone: 'success' });
    },
    onError: (error) => {
      feedback.show({
        message:
          error.message === 'offline'
            ? 'Sem internet. Conecte-se para descartar a alteração.'
            : 'Não foi possível completar agora. Tente de novo.',
        tone: 'error',
      });
    },
  });
}

export function useIsSavingTicket(id: TicketId): boolean {
  return useIsMutating({ mutationKey: ticketKeys.writes(id) }) > 0;
}

// Puxar para atualizar: envia o que estiver na fila e traz as mudanças do servidor.
export function useRefreshTickets() {
  const sync = useTicketSync();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: [...ticketKeys.all, 'refresh'],
    networkMode: 'always',
    mutationFn: async () => {
      await sync.refresh();
      await queryClient.invalidateQueries({ queryKey: ticketKeys.list() });
    },
  });
}
