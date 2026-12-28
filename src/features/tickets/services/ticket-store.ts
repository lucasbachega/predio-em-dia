import type { ChangeBus } from '@/modules/core/change-bus';
import type { AppError, RuleCode } from '@/modules/core/errors';
import type { SqlExecutor, SqlRunner } from '@/modules/database';
import type { EntitySyncState, OutboxStore } from '@/modules/offline';
import { failure, success, type Result } from '@/utils/result';

import type { Ticket, TicketId } from '../model/ticket';

import type { StoredTicket, TicketRepository } from './ports';
import type { QueueOperation } from './queue-operations';
import { TICKET_ENTITY } from './ticket-sync';

// Guarda os chamados no celular. Toda escrita grava o chamado e a operação da fila na mesma
// transação (nunca um sem o outro) e depois avisa as telas e a fila que algo mudou.

export interface TicketView {
  readonly ticket: Ticket;
  readonly sync: EntitySyncState;
}

export interface TicketDetailView extends TicketView {
  // Código do último erro quando o envio falhou de vez (ex.: "invalid_transition").
  readonly syncError: string | null;
}

export type TicketResult = Result<Ticket, AppError>;

// O que o caso de uso decide ao alterar um chamado: o chamado novo e a operação para a fila
// (ou nenhuma), ou a regra que impediu a mudança.
export type ChangeDecision = Result<
  { readonly ticket: Ticket; readonly operation: QueueOperation | null },
  RuleCode
>;

// Consultas à fila sobre o chamado que está sendo alterado (usadas pelo "Desfazer").
export interface PendingQueue {
  readonly cancelPendingDelete: () => Promise<boolean>;
  readonly hasOperations: () => Promise<boolean>;
}

export interface TicketStore {
  readonly list: () => Promise<readonly TicketView[]>;
  readonly find: (ticketId: TicketId) => Promise<TicketDetailView | null>;
  readonly insert: (ticket: Ticket, operation: QueueOperation) => Promise<void>;
  readonly change: (
    ticketId: TicketId,
    decide: (stored: StoredTicket, queue: PendingQueue) => ChangeDecision | Promise<ChangeDecision>,
  ) => Promise<TicketResult>;
}

interface TicketStoreDependencies {
  readonly db: SqlExecutor;
  readonly repository: TicketRepository;
  readonly outbox: OutboxStore;
  readonly changes: ChangeBus;
}

export function createTicketStore({
  db,
  repository,
  outbox,
  changes,
}: TicketStoreDependencies): TicketStore {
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

  const pendingQueue = (transaction: SqlRunner, ticketId: TicketId): PendingQueue => ({
    cancelPendingDelete: () => outbox.cancelPendingDelete(transaction, TICKET_ENTITY, ticketId),
    hasOperations: () => outbox.hasOps(transaction, TICKET_ENTITY, ticketId),
  });

  const notifyChange = () => {
    changes.emit(TICKET_ENTITY);
  };

  return {
    list: async () => {
      const [tickets, syncStates] = await Promise.all([
        repository.listActive(db),
        outbox.statesOf(db, TICKET_ENTITY),
      ]);
      return tickets.map((ticket) => ({ ticket, sync: syncStates.get(ticket.id) ?? 'synced' }));
    },

    find: async (ticketId) => {
      const stored = await repository.find(db, ticketId);
      if (stored === null || stored.ticket.deletedAt !== null) return null;
      const sync = await outbox.stateOf(db, TICKET_ENTITY, ticketId);
      const syncError =
        sync === 'failed' ? await outbox.failureOf(db, TICKET_ENTITY, ticketId) : null;
      return { ticket: stored.ticket, sync, syncError };
    },

    insert: async (ticket, operation) => {
      await db.transaction(async (transaction) => {
        await repository.insert(transaction, ticket);
        await enqueue(transaction, ticket.id, null, operation);
      });
      notifyChange();
    },

    change: async (ticketId, decide) => {
      const { result, saved } = await db.transaction(
        async (transaction): Promise<{ result: TicketResult; saved: boolean }> => {
          const stored = await repository.find(transaction, ticketId);
          if (stored === null) return { result: failure({ kind: 'not_found' }), saved: false };

          const decision = await decide(stored, pendingQueue(transaction, ticketId));
          if (!decision.ok) {
            return { result: failure({ kind: 'rule', code: decision.error }), saved: false };
          }

          const { ticket, operation } = decision.value;
          if (ticket === stored.ticket) return { result: success(ticket), saved: false };
          await repository.save(transaction, ticket);
          if (operation !== null) {
            await enqueue(transaction, ticketId, stored.serverVersion, operation);
          }
          return { result: success(ticket), saved: true };
        },
      );
      if (saved) notifyChange();
      return result;
    },
  };
}
