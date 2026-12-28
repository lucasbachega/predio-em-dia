import type { TicketPatch } from '@contracts/ticket.ts';

import type { RuleCode } from '@/modules/core/errors';
import { failure, success, type Result } from '@/utils/result';

import { canDelete, canTransition } from './rules';
import type { ResolutionValues, TicketFormValues } from './schema';
import type { Ticket, TicketId } from './ticket';

export interface TicketChange {
  readonly ticket: Ticket;
  readonly patch: TicketPatch;
}

const EDITABLE_FIELDS = ['title', 'description', 'location', 'category', 'urgency'] as const;

export function createTicket(id: TicketId, values: TicketFormValues, now: string): Ticket {
  return {
    id,
    ...values,
    status: 'open',
    assignedProfessionalName: null,
    resolvedAt: null,
    resolutionCostCents: null,
    resolutionNote: null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}

// O patch leva só o que mudou: menos conflito no servidor quando dois aparelhos editam.
export function editTicket(
  ticket: Ticket,
  values: TicketFormValues,
  now: string,
): Result<TicketChange | null, RuleCode> {
  if (ticket.deletedAt !== null) return failure('ticket_deleted');

  const changed = EDITABLE_FIELDS.filter((field) => ticket[field] !== values[field]);
  if (changed.length === 0) return success(null);

  const patch: TicketPatch = Object.fromEntries(changed.map((field) => [field, values[field]]));
  return success({ ticket: { ...ticket, ...values, updatedAt: now }, patch });
}

export function resolveTicket(
  ticket: Ticket,
  resolution: ResolutionValues,
  now: string,
): Result<TicketChange, RuleCode> {
  if (ticket.deletedAt !== null) return failure('ticket_deleted');
  if (!canTransition(ticket.status, 'resolved')) return failure('invalid_transition');

  return success({
    ticket: {
      ...ticket,
      status: 'resolved',
      resolvedAt: now,
      resolutionCostCents: resolution.costCents,
      resolutionNote: resolution.note,
      updatedAt: now,
    },
    patch: {
      status: 'resolved',
      resolutionCostCents: resolution.costCents,
      resolutionNote: resolution.note,
    },
  });
}

// Reabrir limpa a resolução; o servidor faz o mesmo ao receber status "open".
export function reopenTicket(ticket: Ticket, now: string): Result<TicketChange, RuleCode> {
  if (ticket.deletedAt !== null) return failure('ticket_deleted');
  if (!canTransition(ticket.status, 'open')) return failure('invalid_transition');

  return success({
    ticket: {
      ...ticket,
      status: 'open',
      resolvedAt: null,
      resolutionCostCents: null,
      resolutionNote: null,
      updatedAt: now,
    },
    patch: { status: 'open' },
  });
}

export function deleteTicket(ticket: Ticket, now: string): Result<Ticket, RuleCode> {
  if (ticket.deletedAt !== null) return failure('ticket_deleted');
  if (!canDelete(ticket)) return failure('ticket_in_progress');
  return success({ ...ticket, deletedAt: now, updatedAt: now });
}

export function restoreTicket(ticket: Ticket, now: string): Ticket {
  return { ...ticket, deletedAt: null, updatedAt: now };
}
