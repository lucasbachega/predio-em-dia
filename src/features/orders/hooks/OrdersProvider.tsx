import { createContext, useContext, type ReactNode } from 'react';

import type { OrderService } from '../services/order-service';

const OrdersContext = createContext<OrderService | null>(null);

// Injeta o serviço de pedidos do usuário logado. Os dados ficam no TanStack Query.
export function OrdersProvider({
  service,
  children,
}: {
  readonly service: OrderService;
  readonly children: ReactNode;
}): React.JSX.Element {
  return <OrdersContext.Provider value={service}>{children}</OrdersContext.Provider>;
}

export function useOrderService(): OrderService {
  const service = useContext(OrdersContext);
  if (service === null) throw new Error('As telas de pedido precisam de um OrdersProvider');
  return service;
}
