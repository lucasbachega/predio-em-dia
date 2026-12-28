import type { ChangeBus } from '@/lib/change-bus';
import type { SqlExecutor, SqlRunner } from '@/lib/database';
import type { EntitySyncState, OutboxStore } from '@/lib/offline';
import { failure, success, type Result } from '@/utils/result';

import type { ResolutionValues, TicketFormValues } from '../model/schema';
import {
  createTicket,
  deleteTicket,
  editTicket,
  reopenTicket,
  resolveTicket,
  restoreTicket,
  type Ticket,
  type TicketChange,
  type TicketError,
  type TicketId,
} from '../model/ticket';
import {
  findTicket,
  insertTicket,
  listActiveTickets,
  saveTicket,
  type StoredTicket,
} from './repository';
import {
  createOperation,
  deleteOperation,
  TICKET_ENTITY,
  updateOperation,
  type QueueOperation,
} from './sync';

// Casos de uso dos chamados, todos no celular e sem internet. Cada escrita aplica a regra de
// ticket.ts, grava o chamado e a operação da fila na mesma transação (nunca um sem o outro) e avisa
// as telas e a fila que o banco mudou. Nenhuma fala com a API: quem envia é a fila offline.

export interface TicketView {
  readonly ticket: Ticket;
  readonly sync: EntitySyncState;
}

export interface TicketDetailView extends TicketView {
  // Código do último erro quando o envio falhou de vez (ex.: "invalid_transition").
  readonly syncError: string | null;
}

export type TicketResult = Result<Ticket, TicketError>;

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
  readonly outbox: OutboxStore;
  readonly changes: ChangeBus;
  readonly newId: () => string;
  readonly now: () => Date;
}

// O que uma escrita decide: o chamado novo e a operação para a fila (ou nenhuma).
type Decision = Result<
  { readonly ticket: Ticket; readonly operation: QueueOperation | null },
  TicketError
>;

// Consultas à fila sobre o chamado que está sendo alterado (usadas pelo "Desfazer").
interface PendingQueue {
  readonly cancelPendingDelete: () => Promise<boolean>;
  readonly hasOperations: () => Promise<boolean>;
}

export function createTicketService({
  db,
  outbox,
  changes,
  newId,
  now,
}: TicketServiceDependencies): TicketService {
  const timestamp = () => now().toISOString();

  const enqueue = (
    transaction: SqlRunner,
    ticketId: TicketId,
    baseVersion: number | null,
    operation: QueueOperation,
  ) =>
    outbox.enqueue(transaction, {
      entity: TICKET_ENTITY,
      entityId: ticketId,
      baseVersion,
      ...operation,
    });

  const notifyChange = () => {
    changes.emit(TICKET_ENTITY);
  };

  // Lê o chamado, pergunta à regra o que fazer e grava tudo numa transação só.
  async function change(
    ticketId: TicketId,
    decide: (stored: StoredTicket, queue: PendingQueue) => Decision | Promise<Decision>,
  ): Promise<TicketResult> {
    const { result, saved } = await db.transaction(
      async (transaction): Promise<{ result: TicketResult; saved: boolean }> => {
        const stored = await findTicket(transaction, ticketId);
        if (stored === null) return { result: failure('not_found'), saved: false };

        const decision = await decide(stored, {
          cancelPendingDelete: () =>
            outbox.cancelPendingDelete(transaction, TICKET_ENTITY, ticketId),
          hasOperations: () => outbox.hasOps(transaction, TICKET_ENTITY, ticketId),
        });
        if (!decision.ok) return { result: failure(decision.error), saved: false };

        const { ticket, operation } = decision.value;
        if (ticket === stored.ticket) return { result: success(ticket), saved: false };
        await saveTicket(transaction, ticket);
        if (operation !== null) {
          await enqueue(transaction, ticketId, stored.serverVersion, operation);
        }
        return { result: success(ticket), saved: true };
      },
    );
    if (saved) notifyChange();
    return result;
  }

  // Resultado de uma regra que gera patch → o chamado novo e o "update" para a fila.
  const withUpdate = (changed: Result<TicketChange, TicketError>): Decision =>
    changed.ok
      ? success({ ticket: changed.value.ticket, operation: updateOperation(changed.value.patch) })
      : changed;

  return {
    list: async () => {
      const [tickets, syncStates] = await Promise.all([
        listActiveTickets(db),
        outbox.statesOf(db, TICKET_ENTITY),
      ]);
      return tickets.map((ticket) => ({ ticket, sync: syncStates.get(ticket.id) ?? 'synced' }));
    },

    get: async (ticketId) => {
      const stored = await findTicket(db, ticketId);
      if (stored === null || stored.ticket.deletedAt !== null) return null;
      const sync = await outbox.stateOf(db, TICKET_ENTITY, ticketId);
      const syncError =
        sync === 'failed' ? await outbox.failureOf(db, TICKET_ENTITY, ticketId) : null;
      return { ticket: stored.ticket, sync, syncError };
    },

    create: async (values) => {
      const ticket = createTicket(newId() as TicketId, values, timestamp());
      await db.transaction(async (transaction) => {
        await insertTicket(transaction, ticket);
        await enqueue(transaction, ticket.id, null, createOperation(ticket));
      });
      notifyChange();
      return ticket;
    },

    update: (ticketId, values) =>
      change(ticketId, ({ ticket }) => {
        const edit = editTicket(ticket, values, timestamp());
        if (!edit.ok) return edit;
        // Nada mudou: não grava nem põe na fila.
        if (edit.value === null) return success({ ticket, operation: null });
        return withUpdate(success(edit.value));
      }),

    resolve: (ticketId, resolution) =>
      change(ticketId, ({ ticket }) => withUpdate(resolveTicket(ticket, resolution, timestamp()))),

    reopen: (ticketId) =>
      change(ticketId, ({ ticket }) => withUpdate(reopenTicket(ticket, timestamp()))),

    remove: (ticketId) =>
      change(ticketId, ({ ticket }) => {
        const deleted = deleteTicket(ticket, timestamp());
        if (!deleted.ok) return deleted;
        return success({ ticket: deleted.value, operation: deleteOperation(now()) });
      }),

    restore: (ticketId) =>
      change(ticketId, async ({ ticket, serverVersion }, queue) => {
        if (ticket.deletedAt === null) return success({ ticket, operation: null });
        const restored = restoreTicket(ticket, timestamp());

        // A exclusão ainda estava esperando na fila: basta tirá-la de lá.
        if (await queue.cancelPendingDelete()) {
          return success({ ticket: restored, operation: null });
        }

        // O chamado nunca chegou ao servidor e o "create" saiu da fila junto com o delete:
        // cria de novo a partir do que está no celular.
        const neverSynced = serverVersion === null && !(await queue.hasOperations());
        if (neverSynced) return success({ ticket: restored, operation: createOperation(restored) });

        return failure('undo_unavailable');
      }),
  };
}
