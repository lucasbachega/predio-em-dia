export { createOrderService, type OrderService } from './services/order-service';
export type { OrdersGateway } from './services/ports';
export type { ProfessionalId, TicketForOrder } from './model/order';
export { createSupabaseOrdersGateway } from './data/supabase-orders-gateway';
export { OrderSummaryScreen } from './screens/OrderSummaryScreen';
export { OrdersProvider } from './hooks/OrdersProvider';
export { ProfessionalsScreen } from './screens/ProfessionalsScreen';
export { RequestServiceScreen } from './screens/RequestServiceScreen';
