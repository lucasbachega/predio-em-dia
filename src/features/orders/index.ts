export { createOrderService, type OrderService } from './application';
export type { ProfessionalId, TicketForOrder } from './domain';
export { createSupabaseOrdersGateway } from './infrastructure/supabase-orders-gateway';
export * from './presentation';
