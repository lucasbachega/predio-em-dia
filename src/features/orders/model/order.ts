import type { TicketCategory, TicketStatus } from '@contracts/ticket.ts';

import type { Brand } from '@/modules/core/brand';

export type ProfessionalId = Brand<string, 'ProfessionalId'>;
export type OrderId = Brand<string, 'OrderId'>;

export const PREFERRED_PERIODS = ['morning', 'afternoon'] as const;
export type PreferredPeriod = (typeof PREFERRED_PERIODS)[number];

export type OrderStatus = 'requested' | 'cancelled';

export interface Professional {
  readonly id: ProfessionalId;
  readonly name: string;
  readonly category: TicketCategory;
  readonly rating: number;
  readonly reviewsCount: number;
  readonly region: string;
  readonly priceFromCents: number;
  readonly bio: string | null;
}

export interface OrderSummary {
  readonly id: OrderId;
  readonly ticketId: string;
  readonly protocol: string;
  readonly status: OrderStatus;
  readonly preferredDate: string;
  readonly preferredPeriod: PreferredPeriod;
  readonly notes: string | null;
  // Preço de referência copiado no momento do pedido.
  readonly priceFromCents: number;
  readonly createdAt: string;
  readonly professional: {
    readonly name: string;
    readonly region: string;
    readonly rating: number;
  };
}

// O que o pedido precisa saber do chamado; a feature de chamados não é importada aqui.
export interface TicketForOrder {
  readonly id: string;
  readonly title: string;
  readonly category: TicketCategory;
  readonly status: TicketStatus;
}
