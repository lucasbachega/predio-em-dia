import type { ChangeBus } from '@/modules/core/change-bus';
import type { SqlExecutor } from '@/modules/database';
import type { OutboxStore } from '@/modules/offline';
import { failure, success } from '@/utils/result';

import {
  createTicket,
  deleteTicket,
  editTicket,
  reopenTicket,
  resolveTicket,
  restoreTicket,
} from '../model/operations';
import type { ResolutionValues, TicketFormValues } from '../model/schema';
import type { Ticket, TicketId } from '../model/ticket';

import type { TicketRepository } from './ports';
import { createOperation, deleteOperation, updateOperation } from './queue-operations';
import {
  createTicketStore,
  type TicketDetailView,
  type TicketResult,
  type TicketView,
} from './ticket-store';

// Casos de uso dos chamados. Cada um aplica a regra do model, escolhe a operação da fila e pede
// ao ticket-store para gravar. Nenhum deles fala com a API: quem envia é a fila offline.

export interface TicketService {
  readonly list: () => Promise<readonly TicketView[]>;
  readonly get: (ticketId: TicketId) => Promise<TicketDetailView | null>;
  readonly create: (values: TicketFormValues) => Promise<Ticket>;
  readonly update: (ticketId: TicketId, values: TicketFormValues) => Promise<TicketResult>;
  readonly resolve: (ticketId: TicketId, resolution: ResolutionValues) => Promise<TicketResult>;
  readonly reopen: (ticketId: TicketId) => Promise<TicketResult>;
  readonly remove: (ticketId: TicketId) => Promise<TicketResult>;
  readonly restore: (ticketId: TicketId) => Promise<TicketResult>;
}

interface TicketServiceDependencies {
  readonly db: SqlExecutor;
  readonly repository: TicketRepository;
  readonly outbox: OutboxStore;
  readonly changes: ChangeBus;
  readonly newId: () => string;
  readonly now: () => Date;
}

export function createTicketService({
  newId,
  now,
  ...storage
}: TicketServiceDependencies): TicketService {
  const store = createTicketStore(storage);
  const timestamp = () => now().toISOString();

  return {
    list: store.list,

    get: store.find,

    create: async (values) => {
      const ticket = createTicket(newId() as TicketId, values, timestamp());
      await store.insert(ticket, createOperation(ticket));
      return ticket;
    },

    update: (ticketId, values) =>
      store.change(ticketId, ({ ticket }) => {
        const edit = editTicket(ticket, values, timestamp());
        if (!edit.ok) return edit;
        // Nada mudou: não grava nem põe na fila.
        if (edit.value === null) return success({ ticket, operation: null });
        return success({ ticket: edit.value.ticket, operation: updateOperation(edit.value.patch) });
      }),

    resolve: (ticketId, resolution) =>
      store.change(ticketId, ({ ticket }) => {
        const resolved = resolveTicket(ticket, resolution, timestamp());
        if (!resolved.ok) return resolved;
        return success({
          ticket: resolved.value.ticket,
          operation: updateOperation(resolved.value.patch),
        });
      }),

    reopen: (ticketId) =>
      store.change(ticketId, ({ ticket }) => {
        const reopened = reopenTicket(ticket, timestamp());
        if (!reopened.ok) return reopened;
        return success({
          ticket: reopened.value.ticket,
          operation: updateOperation(reopened.value.patch),
        });
      }),

    remove: (ticketId) =>
      store.change(ticketId, ({ ticket }) => {
        const deleted = deleteTicket(ticket, timestamp());
        if (!deleted.ok) return deleted;
        return success({ ticket: deleted.value, operation: deleteOperation(now()) });
      }),

    restore: (ticketId) =>
      store.change(ticketId, async ({ ticket, serverVersion }, queue) => {
        if (ticket.deletedAt === null) return success({ ticket, operation: null });
        const restored = restoreTicket(ticket, timestamp());

        // A exclusão ainda estava esperando na fila: basta tirá-la de lá.
        if (await queue.cancelPendingDelete())
          return success({ ticket: restored, operation: null });

        // O chamado nunca chegou ao servidor e o "create" saiu da fila junto com o delete:
        // cria de novo a partir do que está no celular.
        const neverSynced = serverVersion === null && !(await queue.hasOperations());
        if (neverSynced) return success({ ticket: restored, operation: createOperation(restored) });

        return failure('undo_unavailable');
      }),
  };
}
