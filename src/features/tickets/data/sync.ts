import { TicketPatch, TicketRecord, type TicketCreateData } from '@contracts/ticket.ts';
import type { OperationKind, SyncEntityAdapter } from '@/lib/offline';
import type { JsonObject } from '@/utils/json';

import { canTransition, type Ticket, type TicketId } from '../model/ticket';
import { removeTicket, saveServerState } from './repository';

// Como os chamados entram na fila offline (lib/offline) e como as mudanças do servidor voltam.
// A fila é genérica: ela só conhece o nome da entidade e o adapter no fim deste arquivo.

export const TICKET_ENTITY = 'ticket';

// Campos que um "create" leva; edições antes do primeiro envio são fundidas nele.
export const TICKET_CREATE_KEYS: ReadonlySet<string> = new Set<keyof TicketCreateData>([
  'title',
  'description',
  'location',
  'category',
  'urgency',
]);

// --- Operações que o celular põe na fila -------------------------------------------------------

export interface QueueOperation {
  readonly kind: OperationKind;
  readonly payload: JsonObject;
  // A fila só envia a partir deste instante (usado pelo "Desfazer" da exclusão).
  readonly notBefore?: number;
}

// Tempo em que o "Desfazer" da exclusão ainda funciona: o delete espera na fila sem sair do celular.
export const UNDO_WINDOW_MS = 8_000;

export function createOperation(ticket: Ticket): QueueOperation {
  const { title, description, location, category, urgency } = ticket;
  const data: TicketCreateData = { title, description, location, category, urgency };
  return { kind: 'create', payload: { ...data } };
}

// Leva só os campos que mudaram: menos conflito quando dois celulares editam o mesmo chamado.
export function updateOperation(patch: TicketPatch): QueueOperation {
  return { kind: 'update', payload: patch };
}

export function deleteOperation(now: Date): QueueOperation {
  return { kind: 'delete', payload: {}, notBefore: now.getTime() + UNDO_WINDOW_MS };
}

// --- O que vem do servidor ---------------------------------------------------------------------

export function fromRecord(record: TicketRecord): Ticket {
  const { version: _version, ...ticket } = record;
  return { ...ticket, id: record.id as TicketId };
}

// Reaplica uma edição pendente sobre o estado do servidor (mesma regra do apply_ticket_op).
export function applyPatch(ticket: Ticket, patch: TicketPatch, now: string): Ticket {
  const next: Ticket = {
    ...ticket,
    ...(patch.title === undefined ? {} : { title: patch.title }),
    ...(patch.description === undefined ? {} : { description: patch.description }),
    ...(patch.location === undefined ? {} : { location: patch.location }),
    ...(patch.category === undefined ? {} : { category: patch.category }),
    ...(patch.urgency === undefined ? {} : { urgency: patch.urgency }),
  };
  const status = patch.status ?? next.status;
  const reopening = patch.status === 'open';

  return {
    ...next,
    status,
    resolvedAt:
      patch.status === undefined ? next.resolvedAt : reopening ? null : (next.resolvedAt ?? now),
    resolutionCostCents:
      patch.resolutionCostCents !== undefined
        ? patch.resolutionCostCents
        : reopening
          ? null
          : next.resolutionCostCents,
    resolutionNote:
      patch.resolutionNote !== undefined
        ? patch.resolutionNote
        : reopening
          ? null
          : next.resolutionNote,
  };
}

// --- Conflitos -----------------------------------------------------------------------------------

export type TicketSyncNotice =
  'deleted_elsewhere' | 'status_changed_elsewhere' | 'delete_cancelled_in_progress';

export type TicketConflictResolution =
  | { readonly type: 'drop'; readonly notice: TicketSyncNotice | null }
  | {
      readonly type: 'resend';
      readonly patch: TicketPatch | null;
      readonly notice: TicketSyncNotice | null;
    };

interface ConflictingOperation {
  readonly kind: OperationKind;
  readonly patch: TicketPatch | null;
}

// Em ordem: a exclusão no servidor vence; o servidor manda no que é dele (status fora das
// transições manuais, "em andamento"); o resto do que o síndico editou é reenviado.
export function resolveTicketConflict(
  operation: ConflictingOperation,
  current: TicketRecord | null,
): TicketConflictResolution {
  if (current === null || current.deletedAt !== null) {
    return { type: 'drop', notice: operation.kind === 'delete' ? null : 'deleted_elsewhere' };
  }
  if (operation.kind === 'create') return { type: 'drop', notice: null };
  if (operation.kind === 'delete') {
    return current.status === 'in_progress'
      ? { type: 'drop', notice: 'delete_cancelled_in_progress' }
      : { type: 'resend', patch: null, notice: null };
  }

  const { status, ...rest } = operation.patch ?? {};
  const keepStatus = status !== undefined && canTransition(current.status, status);
  const notice =
    status !== undefined && !keepStatus && status !== current.status
      ? 'status_changed_elsewhere'
      : null;
  const patch: TicketPatch = keepStatus ? { ...rest, status } : rest;

  const hasChanges = Object.values(patch).some((value: unknown) => value !== undefined);
  return hasChanges ? { type: 'resend', patch, notice } : { type: 'drop', notice };
}

// --- O adapter que a fila usa ------------------------------------------------------------------

export function createTicketSyncAdapter({ now }: { readonly now: () => Date }): SyncEntityAdapter {
  return {
    entity: TICKET_ENTITY,

    identify: (record) => {
      const { id, version } = TicketRecord.parse(record);
      return { id, version };
    },

    applyServerState: async (transaction, record, pending) => {
      const server = TicketRecord.parse(record);
      const timestamp = now().toISOString();
      let ticket = fromRecord(server);
      for (const operation of pending) {
        if (operation.kind === 'update')
          ticket = applyPatch(ticket, TicketPatch.parse(operation.payload), timestamp);
        if (operation.kind === 'delete') ticket = { ...ticket, deletedAt: timestamp };
      }
      await saveServerState(transaction, ticket, server.version);
    },

    removeLocal: (transaction, id) => removeTicket(transaction, id as TicketId),

    resolveConflict: (operation, current) => {
      const server = current === null ? null : TicketRecord.parse(current);
      const resolution = resolveTicketConflict(
        {
          kind: operation.kind,
          patch: operation.kind === 'update' ? TicketPatch.parse(operation.payload) : null,
        },
        server,
      );
      if (server === null || server.deletedAt !== null) {
        return { type: 'discard_entity', notice: resolution.notice };
      }
      return resolution.type === 'drop'
        ? { type: 'drop', notice: resolution.notice }
        : { type: 'resend', payload: resolution.patch ?? {}, notice: resolution.notice };
    },
  };
}
