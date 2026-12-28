import type { TicketCategory } from '@contracts/ticket.ts';

import { err, ok, type Result } from '@/modules/core/result';
import type { FlushError } from '@/modules/offline';

import type { OrderId, OrderSummary, Professional } from '../model';

import type {
  CreatedOrder,
  OrderError,
  OrdersGateway,
  RequestServiceInput,
} from './orders-gateway';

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

interface Deps {
  readonly gateway: OrdersGateway;
  readonly sync: TicketSyncPort;
  readonly isOnline: () => boolean;
}

const FLUSH_ERROR: Readonly<Record<FlushError, OrderError>> = {
  offline: 'offline',
  unauthorized: 'unauthorized',
  failed: 'ticket_not_synced',
  unavailable: 'ticket_not_synced',
};

export function createOrderService({ gateway, sync, isOnline }: Deps): OrderService {
  const online = <T>(work: () => Promise<Result<T, OrderError>>) =>
    isOnline() ? work() : Promise.resolve(err<OrderError>('offline'));

  // Depois do pedido ou do cancelamento, o pull traz o status novo do chamado para o aparelho.
  const refreshTickets = async () => {
    try {
      await sync.refresh();
    } catch {
      // O próximo gatilho da fila traz o status; o pedido em si já foi feito.
    }
  };

  return {
    listProfessionals: (category) => online(() => gateway.listProfessionals(category)),

    // Chamado criado offline ainda não existe no servidor: sobe ele antes de pedir.
    requestService: (input) =>
      online(async () => {
        const flushed = await sync.flushTicket(input.ticketId);
        if (!flushed.ok) return err(FLUSH_ERROR[flushed.error]);
        const created = await gateway.requestService(input);
        if (created.ok) await refreshTickets();
        return created;
      }),

    activeOrder: (ticketId) => online(() => gateway.activeOrder(ticketId)),

    cancel: (orderId) =>
      online(async () => {
        const result = await gateway.cancel(orderId);
        if (result.ok) await refreshTickets();
        return result.ok ? ok(undefined) : result;
      }),
  };
}
