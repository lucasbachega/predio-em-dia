import type { TicketPatch, TicketRecord } from '@contracts/ticket.ts';

import { canTransition } from './rules';
import type { Ticket, TicketId } from './ticket';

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
  readonly kind: 'create' | 'update' | 'delete';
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
