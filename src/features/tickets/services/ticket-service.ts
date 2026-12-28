import type { TicketCreateData } from '@contracts/ticket.ts';

import type { ChangeBus } from '@/modules/core/change-bus';
import type { AppError, RuleCode } from '@/modules/core/errors';
import type { JsonObject } from '@/modules/core/json';
import { err, ok, type Result } from '@/modules/core/result';
import type { SqlExecutor, SqlRunner } from '@/modules/database';
import type { EntitySyncState, OpKind, OutboxStore } from '@/modules/offline';

import {
  createTicket,
  deleteTicket,
  editTicket,
  reopenTicket,
  resolveTicket,
  restoreTicket,
  type ResolutionValues,
  type Ticket,
  type TicketFormValues,
  type TicketId,
} from '../model';

import type { StoredTicket, TicketRepository } from './ticket-repository';

export const TICKET_ENTITY = 'ticket';

// Janela para o "Desfazer" da exclusão: o delete fica na fila sem sair do aparelho.
export const UNDO_WINDOW_MS = 8_000;

export const TICKET_CREATE_KEYS: ReadonlySet<string> = new Set<keyof TicketCreateData>([
  'title',
  'description',
  'location',
  'category',
  'urgency',
]);

export interface TicketView {
  readonly ticket: Ticket;
  readonly sync: EntitySyncState;
}

export interface TicketDetailView extends TicketView {
  // Código do último erro quando o envio falhou de vez (ex.: "invalid_transition").
  readonly syncError: string | null;
}

export type TicketResult = Result<Ticket, AppError>;

export interface TicketService {
  readonly list: () => Promise<readonly TicketView[]>;
  readonly get: (id: TicketId) => Promise<TicketDetailView | null>;
  readonly create: (values: TicketFormValues) => Promise<Ticket>;
  readonly update: (id: TicketId, values: TicketFormValues) => Promise<TicketResult>;
  readonly resolve: (id: TicketId, resolution: ResolutionValues) => Promise<TicketResult>;
  readonly reopen: (id: TicketId) => Promise<TicketResult>;
  readonly remove: (id: TicketId) => Promise<TicketResult>;
  readonly restore: (id: TicketId) => Promise<TicketResult>;
}

interface Deps {
  readonly db: SqlExecutor;
  readonly repository: TicketRepository;
  readonly outbox: OutboxStore;
  readonly changes: ChangeBus;
  readonly newId: () => string;
  readonly now: () => Date;
}

interface Op {
  readonly kind: OpKind;
  readonly payload: JsonObject;
  readonly notBefore?: number;
}

type Change = Result<{ readonly ticket: Ticket; readonly op: Op | null }, RuleCode>;

function createData(ticket: Ticket): TicketCreateData {
  const { title, description, location, category, urgency } = ticket;
  return { title, description, location, category, urgency };
}

export function createTicketService({
  db,
  repository,
  outbox,
  changes,
  newId,
  now,
}: Deps): TicketService {
  const enqueue = (tx: SqlRunner, id: TicketId, baseVersion: number | null, op: Op) =>
    outbox.enqueue(tx, { entity: TICKET_ENTITY, entityId: id, baseVersion, ...op });

  // Chamado e operação na fila são gravados na mesma transação.
  async function change(
    id: TicketId,
    apply: (stored: StoredTicket, tx: SqlRunner) => Change | Promise<Change>,
  ): Promise<TicketResult> {
    const { result, wrote } = await db.transaction(
      async (tx): Promise<{ result: TicketResult; wrote: boolean }> => {
        const stored = await repository.find(tx, id);
        if (stored === null) return { result: err({ kind: 'not_found' }), wrote: false };

        const outcome = await apply(stored, tx);
        if (!outcome.ok) {
          return { result: err({ kind: 'rule', code: outcome.error }), wrote: false };
        }

        const { ticket, op } = outcome.value;
        if (ticket === stored.ticket) return { result: ok(ticket), wrote: false };
        await repository.save(tx, ticket);
        if (op !== null) await enqueue(tx, id, stored.serverVersion, op);
        return { result: ok(ticket), wrote: true };
      },
    );
    if (wrote) changes.emit(TICKET_ENTITY);
    return result;
  }

  const timestamp = () => now().toISOString();

  return {
    list: async () => {
      const [tickets, states] = await Promise.all([
        repository.listActive(db),
        outbox.statesOf(db, TICKET_ENTITY),
      ]);
      return tickets.map((ticket) => ({ ticket, sync: states.get(ticket.id) ?? 'synced' }));
    },

    get: async (id) => {
      const stored = await repository.find(db, id);
      if (stored === null || stored.ticket.deletedAt !== null) return null;
      const sync = await outbox.stateOf(db, TICKET_ENTITY, id);
      const syncError = sync === 'failed' ? await outbox.failureOf(db, TICKET_ENTITY, id) : null;
      return { ticket: stored.ticket, sync, syncError };
    },

    create: async (values) => {
      const ticket = createTicket(newId() as TicketId, values, timestamp());
      await db.transaction(async (tx) => {
        await repository.insert(tx, ticket);
        await enqueue(tx, ticket.id, null, { kind: 'create', payload: { ...createData(ticket) } });
      });
      changes.emit(TICKET_ENTITY);
      return ticket;
    },

    update: (id, values) =>
      change(id, ({ ticket }) => {
        const result = editTicket(ticket, values, timestamp());
        if (!result.ok) return result;
        if (result.value === null) return ok({ ticket, op: null });
        return ok({
          ticket: result.value.ticket,
          op: { kind: 'update', payload: result.value.patch },
        });
      }),

    resolve: (id, resolution) =>
      change(id, ({ ticket }) => {
        const result = resolveTicket(ticket, resolution, timestamp());
        return result.ok
          ? ok({ ticket: result.value.ticket, op: { kind: 'update', payload: result.value.patch } })
          : result;
      }),

    reopen: (id) =>
      change(id, ({ ticket }) => {
        const result = reopenTicket(ticket, timestamp());
        return result.ok
          ? ok({ ticket: result.value.ticket, op: { kind: 'update', payload: result.value.patch } })
          : result;
      }),

    remove: (id) =>
      change(id, ({ ticket }) => {
        const result = deleteTicket(ticket, timestamp());
        return result.ok
          ? ok({
              ticket: result.value,
              op: { kind: 'delete', payload: {}, notBefore: now().getTime() + UNDO_WINDOW_MS },
            })
          : result;
      }),

    restore: (id) =>
      change(id, async ({ ticket, serverVersion }, tx) => {
        if (ticket.deletedAt === null) return ok({ ticket, op: null });
        const restored = restoreTicket(ticket, timestamp());

        if (await outbox.cancelPendingDelete(tx, TICKET_ENTITY, id)) {
          return ok({ ticket: restored, op: null });
        }
        // O create foi cancelado junto com o delete (nunca chegou ao servidor): recria a partir da linha.
        const neverSynced = serverVersion === null && !(await outbox.hasOps(tx, TICKET_ENTITY, id));
        return neverSynced
          ? ok({ ticket: restored, op: { kind: 'create', payload: { ...createData(restored) } } })
          : err('undo_unavailable');
      }),
  };
}
