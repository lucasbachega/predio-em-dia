import type { TicketCategory, TicketStatus, TicketUrgency } from '@contracts/ticket.ts';

import type { Brand } from '@/modules/core/brand';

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
