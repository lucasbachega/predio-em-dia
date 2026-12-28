import type { TicketCategory } from '@contracts/ticket.ts';

import type { Result } from '@/modules/core/result';

import type {
  OrderId,
  OrderSummary,
  PreferredPeriod,
  Professional,
  ProfessionalId,
} from '../model';

export type OrderError =
  | 'offline'
  | 'ticket_not_synced'
  | 'ticket_not_found'
  | 'ticket_not_open'
  | 'active_order_exists'
  | 'professional_invalid'
  | 'date_in_past'
  | 'order_not_found'
  | 'order_not_active'
  | 'unauthorized'
  | 'unavailable';

export interface RequestServiceInput {
  readonly ticketId: string;
  readonly professionalId: ProfessionalId;
  readonly preferredDate: string;
  readonly preferredPeriod: PreferredPeriod;
  readonly notes: string | null;
}

export interface CreatedOrder {
  readonly id: OrderId;
  readonly protocol: string;
}

// Hoje é o Supabase (RPC); com a integração real do Gisul, vira outro adapter desta porta.
export interface OrdersGateway {
  readonly listProfessionals: (
    category: TicketCategory,
  ) => Promise<Result<readonly Professional[], OrderError>>;
  readonly requestService: (
    input: RequestServiceInput,
  ) => Promise<Result<CreatedOrder, OrderError>>;
  readonly activeOrder: (ticketId: string) => Promise<Result<OrderSummary | null, OrderError>>;
  readonly cancel: (orderId: OrderId) => Promise<Result<void, OrderError>>;
}
