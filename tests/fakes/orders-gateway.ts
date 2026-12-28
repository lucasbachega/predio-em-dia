import { failure, success } from '@/utils/result';
import type { OrdersGateway } from '@/features/orders/services/ports';
import type {
  OrderId,
  OrderSummary,
  Professional,
  ProfessionalId,
} from '@/features/orders/model/order';

import type { FakeSyncServer } from './sync-server';

export const PROFESSIONALS: readonly Professional[] = [
  {
    id: 'bbbbbbbb-0000-4000-8000-000000000001' as ProfessionalId,
    name: 'Portões Ágil',
    category: 'gates',
    rating: 4.5,
    reviewsCount: 40,
    region: 'Centro',
    priceFromCents: 15_000,
    bio: 'Manutenção preventiva de portões automáticos',
  },
  {
    id: 'bbbbbbbb-0000-4000-8000-000000000002' as ProfessionalId,
    name: 'Serralheria Pinheiro',
    category: 'gates',
    rating: 4.8,
    reviewsCount: 64,
    region: 'Zona Oeste',
    priceFromCents: 18_000,
    bio: 'Motores de portão e serralheria em geral',
  },
];

// Mesmas regras do request_service/cancel_service, sobre os chamados do servidor falso da fila.
export function createFakeOrdersGateway(server: FakeSyncServer) {
  const orders = new Map<string, OrderSummary>();
  let sequence = 0;

  const gateway: OrdersGateway = {
    listProfessionals: (category) =>
      Promise.resolve(success(PROFESSIONALS.filter((pro) => pro.category === category))),

    requestService: (input) => {
      const ticket = server.tickets.get(input.ticketId);
      if (ticket === undefined || ticket.deletedAt !== null) {
        return Promise.resolve(failure('ticket_not_found' as const));
      }
      if (ticket.status !== 'open') return Promise.resolve(failure('ticket_not_open' as const));
      const pro = PROFESSIONALS.find((candidate) => candidate.id === input.professionalId);
      if (pro === undefined || pro.category !== ticket.category) {
        return Promise.resolve(failure('professional_invalid' as const));
      }
      const id = `cccccccc-0000-4000-8000-${String(++sequence).padStart(12, '0')}` as OrderId;
      const protocol = `PD-${String(sequence).padStart(8, '0')}`;
      orders.set(id, {
        id,
        ticketId: ticket.id,
        protocol,
        status: 'requested',
        preferredDate: input.preferredDate,
        preferredPeriod: input.preferredPeriod,
        notes: input.notes,
        priceFromCents: pro.priceFromCents,
        createdAt: '2026-12-24T22:00:00.000Z',
        professional: { name: pro.name, region: pro.region, rating: pro.rating },
      });
      server.editElsewhere(ticket.id, {
        status: 'in_progress',
        assignedProfessionalName: pro.name,
      });
      return Promise.resolve(success({ id, protocol }));
    },

    activeOrder: (ticketId) =>
      Promise.resolve(
        success(
          [...orders.values()].find(
            (order) => order.ticketId === ticketId && order.status === 'requested',
          ) ?? null,
        ),
      ),

    cancel: (orderId) => {
      const order = orders.get(orderId);
      if (order === undefined) return Promise.resolve(failure('order_not_found' as const));
      if (order.status !== 'requested')
        return Promise.resolve(failure('order_not_active' as const));
      orders.set(orderId, { ...order, status: 'cancelled' });
      server.editElsewhere(order.ticketId, { status: 'open', assignedProfessionalName: null });
      return Promise.resolve(success(undefined));
    },
  };

  return { gateway, orders };
}
