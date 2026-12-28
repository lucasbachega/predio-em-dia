import type { TicketCategory, TicketStatus, TicketUrgency } from '@contracts/ticket.ts';

import type { Brand } from '@/utils/brand';

export type { TicketCategory, TicketStatus, TicketUrgency } from '@contracts/ticket.ts';
export { TICKET_CATEGORIES, TICKET_STATUSES, TICKET_URGENCIES } from '@contracts/ticket.ts';

export type TicketId = Brand<string, 'TicketId'>;

// Por que uma ação no chamado não foi feita. Cada código tem a sua mensagem em messages.ts.
export type TicketError =
  'not_found' | 'invalid_transition' | 'ticket_in_progress' | 'ticket_deleted' | 'undo_unavailable';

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
