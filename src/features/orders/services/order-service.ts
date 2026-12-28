import type { TicketCategory } from '@contracts/ticket.ts';

import { failure, success, type Result } from '@/utils/result';
import type { FlushError } from '@/modules/offline';

import type { OrderId, OrderSummary, Professional } from '../model/order';

import type { CreatedOrder, OrderError, OrdersGateway, RequestServiceInput } from './ports';

// O que o pedido precisa da fila de chamados.
export interface TicketSyncPort {
  readonly flushTicket: (ticketId: string) => Promise<Result<void, FlushError>>;
  readonly refresh: () => Promise<void>;
}

export interface OrderService {
  readonly listProfessionals: (
    category: TicketCategory,
  ) => Promise<Result<readonly Professional[], OrderError>>;
  readonly requestService: (
    input: RequestServiceInput,
  ) => Promise<Result<CreatedOrder, OrderError>>;
  readonly activeOrder: (ticketId: string) => Promise<Result<OrderSummary | null, OrderError>>;
  readonly cancel: (orderId: OrderId) => Promise<Result<void, OrderError>>;
}

interface OrderServiceDependencies {
  readonly gateway: OrdersGateway;
  readonly sync: TicketSyncPort;
  readonly isOnline: () => boolean;
}

// Por que o chamado não subiu → o que dizer sobre o pedido.
const ORDER_ERROR_BY_FLUSH_ERROR: Readonly<Record<FlushError, OrderError>> = {
  offline: 'offline',
  unauthorized: 'unauthorized',
  failed: 'ticket_not_synced',
  unavailable: 'ticket_not_synced',
};

const OFFLINE = failure<OrderError>('offline');

export function createOrderService({
  gateway,
  sync,
  isOnline,
}: OrderServiceDependencies): OrderService {
  // Depois do pedido ou do cancelamento, o pull traz o status novo do chamado para o aparelho.
  const refreshTickets = async () => {
    try {
      await sync.refresh();
    } catch {
      // O próximo gatilho da fila traz o status; o pedido em si já foi feito.
    }
  };

  return {
    async listProfessionals(category) {
      if (!isOnline()) return OFFLINE;
      return gateway.listProfessionals(category);
    },

    async requestService(input) {
      if (!isOnline()) return OFFLINE;
      // Chamado criado offline ainda não existe no servidor: sobe ele antes de pedir.
      const flushed = await sync.flushTicket(input.ticketId);
      if (!flushed.ok) return failure(ORDER_ERROR_BY_FLUSH_ERROR[flushed.error]);

      const created = await gateway.requestService(input);
      if (created.ok) await refreshTickets();
      return created;
    },

    async activeOrder(ticketId) {
      if (!isOnline()) return OFFLINE;
      return gateway.activeOrder(ticketId);
    },

    async cancel(orderId) {
      if (!isOnline()) return OFFLINE;
      const cancelled = await gateway.cancel(orderId);
      if (!cancelled.ok) return cancelled;
      await refreshTickets();
      return success(undefined);
    },
  };
}
