import type { TicketRecord } from '@contracts/ticket.ts';
import type { Ticket, TicketId } from '@/features/tickets/model/ticket';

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

// Chamado como o servidor devolve (formato do contrato), para simular dados vindos de outro celular.
export function aTicketRecord(overrides: Partial<TicketRecord> = {}): TicketRecord {
  return {
    id: 'c0000000-0000-4000-8000-000000000001',
    title: 'Chamado de outro celular',
    description: null,
    location: 'Hall',
    category: 'electrical',
    urgency: 'medium',
    status: 'open',
    assignedProfessionalName: null,
    resolvedAt: null,
    resolutionCostCents: null,
    resolutionNote: null,
    version: 1,
    createdAt: '2026-12-24T10:00:00.000Z',
    updatedAt: '2026-12-24T10:00:00.000Z',
    deletedAt: null,
    ...overrides,
  };
}
