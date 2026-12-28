import type {
  TicketCategory,
  TicketPatch,
  TicketStatus,
  TicketUrgency,
} from '@contracts/ticket.ts';
import type { Brand } from '@/utils/brand';
import { failure, success, type Result } from '@/utils/result';

import type { ResolutionValues, TicketFormValues } from './schema';

// O que é um chamado e o que pode ser feito com ele. Só regras: sem banco, sem rede e sem tela.

export type { TicketCategory, TicketStatus, TicketUrgency } from '@contracts/ticket.ts';
export { TICKET_CATEGORIES, TICKET_STATUSES, TICKET_URGENCIES } from '@contracts/ticket.ts';

export type TicketId = Brand<string, 'TicketId'>;

export interface Ticket {
  readonly id: TicketId;
  readonly title: string;
  readonly description: string | null;
  readonly location: string;
  readonly category: TicketCategory;
  readonly urgency: TicketUrgency;
  readonly status: TicketStatus;
  readonly assignedProfessionalName: string | null;
  readonly resolvedAt: string | null;
  readonly resolutionCostCents: number | null;
  readonly resolutionNote: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly deletedAt: string | null;
}

// Por que uma ação no chamado não foi feita. Cada código tem a sua mensagem em messages.ts.
export type TicketError =
  'not_found' | 'invalid_transition' | 'ticket_in_progress' | 'ticket_deleted' | 'undo_unavailable';

// O chamado depois da mudança e o patch que vai para o servidor.
export interface TicketChange {
  readonly ticket: Ticket;
  readonly patch: TicketPatch;
}

// "in_progress" só é alcançado pelo pedido ao Gisul, nunca por uma ação manual.
const MANUAL_TRANSITIONS: Readonly<Record<TicketStatus, readonly TicketStatus[]>> = {
  open: ['resolved'],
  in_progress: ['resolved'],
  resolved: ['open'],
};

export function canTransition(from: TicketStatus, to: TicketStatus): boolean {
  return MANUAL_TRANSITIONS[from].includes(to);
}

export function canRequestProfessional(ticket: Ticket, isOnline: boolean): boolean {
  return ticket.status === 'open' && ticket.deletedAt === null && isOnline;
}

export function canDelete(ticket: Ticket): boolean {
  return ticket.status !== 'in_progress' && ticket.deletedAt === null;
}

const URGENCY_RANK: Readonly<Record<TicketUrgency, number>> = { high: 0, medium: 1, low: 2 };

export function compareForOpenList(a: Ticket, b: Ticket): number {
  const byUrgency = URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency];
  if (byUrgency !== 0) return byUrgency;
  return b.createdAt.localeCompare(a.createdAt);
}

// Resolvidos: o mais recente primeiro. Abertos e em andamento: urgência, depois data.
export function compareForStatus(status: TicketStatus): (a: Ticket, b: Ticket) => number {
  if (status !== 'resolved') return compareForOpenList;
  return (a, b) => (b.resolvedAt ?? b.updatedAt).localeCompare(a.resolvedAt ?? a.updatedAt);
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
): Result<TicketChange | null, TicketError> {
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
): Result<TicketChange, TicketError> {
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
export function reopenTicket(ticket: Ticket, now: string): Result<TicketChange, TicketError> {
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

export function deleteTicket(ticket: Ticket, now: string): Result<Ticket, TicketError> {
  if (ticket.deletedAt !== null) return failure('ticket_deleted');
  if (!canDelete(ticket)) return failure('ticket_in_progress');
  return success({ ...ticket, deletedAt: now, updatedAt: now });
}

export function restoreTicket(ticket: Ticket, now: string): Ticket {
  return { ...ticket, deletedAt: null, updatedAt: now };
}
