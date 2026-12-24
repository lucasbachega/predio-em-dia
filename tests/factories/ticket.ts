import type { Ticket, TicketId } from '@/features/tickets/domain';

const BASE: Ticket = {
  id: '6f1c2b0e-6d3a-4a4e-9a8e-2f1d6c7b8a90' as TicketId,
  title: 'Lâmpada queimada',
  description: null,
  location: 'Garagem, vaga 12',
  category: 'electrical',
  urgency: 'low',
  status: 'open',
  assignedProfessionalName: null,
  resolvedAt: null,
  resolutionCostCents: null,
  resolutionNote: null,
  createdAt: '2026-12-20T10:00:00.000Z',
  updatedAt: '2026-12-20T10:00:00.000Z',
  deletedAt: null,
};

export function aTicket(overrides: Partial<Ticket> = {}): Ticket {
  return { ...BASE, ...overrides };
}
