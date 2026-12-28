import type { TicketCategory } from '@contracts/ticket.ts';

// Chaves do cache de pedidos. Ficam à parte para o provider, as consultas e as escritas não se importarem.
export const orderKeys = {
  all: ['orders'] as const,
  professionals: (category: TicketCategory) =>
    [...orderKeys.all, 'professionals', category] as const,
  active: (ticketId: string) => [...orderKeys.all, 'active', ticketId] as const,
};
