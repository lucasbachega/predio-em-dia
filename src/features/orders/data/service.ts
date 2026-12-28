import type { TicketCategory } from '@contracts/ticket.ts';
import { TICKET_ENTITY } from '@/features/tickets';
import type { FlushError, SyncEngine } from '@/lib/offline';
import { failure, success, type Result } from '@/utils/result';

import type {
  CreatedOrder,
  OrderError,
  OrderId,
  OrderSummary,
  Professional,
  RequestServiceInput,
} from '../model/order';
import type { OrdersApi } from './api';

// Regras de um pedido em volta da API: só com internet, o chamado sobe antes do pedido e, depois
// do pedido ou do cancelamento, o celular busca o status novo do chamado.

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
  readonly api: OrdersApi;
  readonly sync: Pick<SyncEngine, 'flushEntity' | 'syncNow'>;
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
  api,
  sync,
  isOnline,
}: OrderServiceDependencies): OrderService {
  // O pull traz o status novo do chamado ("em andamento" ou "aberto") para o celular.
  const refreshTickets = async () => {
    try {
      await sync.syncNow({ pull: true });
    } catch {
      // O próximo gatilho da fila traz o status; o pedido em si já foi feito.
    }
  };

  return {
    async listProfessionals(category) {
      if (!isOnline()) return OFFLINE;
      return api.listProfessionals(category);
    },

    async requestService(input) {
      if (!isOnline()) return OFFLINE;
      // Chamado criado offline ainda não existe no servidor: sobe ele antes de pedir.
      const flushed = await sync.flushEntity(TICKET_ENTITY, input.ticketId);
      if (!flushed.ok) return failure(ORDER_ERROR_BY_FLUSH_ERROR[flushed.error]);

      const created = await api.requestService(input);
      if (created.ok) await refreshTickets();
      return created;
    },

    async activeOrder(ticketId) {
      if (!isOnline()) return OFFLINE;
      return api.activeOrder(ticketId);
    },

    async cancel(orderId) {
      if (!isOnline()) return OFFLINE;
      const cancelled = await api.cancel(orderId);
      if (!cancelled.ok) return cancelled;
      await refreshTickets();
      return success(undefined);
    },
  };
}
