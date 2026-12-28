// API pública dos pedidos: o que as rotas e a montagem do app usam.
// Dentro da feature, cada arquivo importa o outro direto.

// Telas
export { OrderSummaryScreen } from './screens/OrderSummaryScreen';
export { ProfessionalsScreen } from './screens/ProfessionalsScreen';
export { RequestServiceScreen } from './screens/RequestServiceScreen';
export type { ProfessionalId } from './model/order';

// Para a montagem da sessão do usuário (setup/)
export { createOrdersApi, type OrdersApi } from './data/api';
export { createOrderService, type OrderService } from './data/service';
