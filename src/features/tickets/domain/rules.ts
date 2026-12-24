import type { Ticket, TicketStatus } from './ticket';

// "in_progress" só é alcançado pelo pedido ao Gisul (RN04), nunca por uma ação manual.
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

const URGENCY_RANK: Readonly<Record<Ticket['urgency'], number>> = { high: 0, medium: 1, low: 2 };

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
