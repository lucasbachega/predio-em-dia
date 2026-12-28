import { createOrderService } from '@/features/orders/services/order-service';
import { createTicketSyncControls } from '@/features/tickets/services/ticket-sync';
import { createTicketSyncAdapter } from '@/features/tickets/data/ticket-sync-adapter';
import { createSqliteTicketRepository } from '@/features/tickets/data/sqlite-ticket-repository';
import { createSyncEngine, type SyncEngine } from '@/modules/offline';

import { createFakeConnectivity } from '../fakes/auth-service';
import { createFakeOrdersGateway } from '../fakes/orders-gateway';
import { createFakeSyncServer, type FakeSyncServer } from '../fakes/sync-server';

import { createManualTimers, createTicketsHarness, type TicketsHarness } from './tickets';

export interface SyncHarness extends TicketsHarness {
  readonly engine: SyncEngine;
  readonly server: FakeSyncServer;
  readonly connectivity: ReturnType<typeof createFakeConnectivity>;
  readonly timers: ReturnType<typeof createManualTimers>;
  readonly refreshSession: jest.Mock<Promise<boolean>, []>;
  readonly logger: { warn: jest.Mock; error: jest.Mock };
  readonly advance: (ms: number) => void;
}

// Fila real (SQLite + engine + adapter) contra um servidor falso com a semântica do Postgres.
export async function createSyncHarness({
  online = true,
  pullLimit = 200,
  tickets: existing,
}: {
  readonly online?: boolean;
  readonly pullLimit?: number;
  readonly tickets?: TicketsHarness;
} = {}): Promise<SyncHarness> {
  const tickets = existing ?? (await createTicketsHarness());
  const server = createFakeSyncServer();
  const connectivity = createFakeConnectivity(online);
  const timers = createManualTimers();
  const refreshSession = jest.fn<Promise<boolean>, []>(() => Promise.resolve(false));
  const logger = { warn: jest.fn(), error: jest.fn() };

  const engine = createSyncEngine({
    db: tickets.db,
    outbox: tickets.outbox,
    transport: server.transport,
    adapters: [
      createTicketSyncAdapter({
        repository: createSqliteTicketRepository(),
        now: () => tickets.clock.now,
      }),
    ],
    connectivity,
    changes: tickets.changes,
    refreshSession,
    logger,
    now: () => tickets.clock.now.getTime(),
    random: () => 0.5,
    timers: timers.timers,
    pullLimit,
  });

  return {
    ...tickets,
    engine,
    server,
    connectivity,
    timers,
    refreshSession,
    logger,
    advance: (ms) => {
      tickets.clock.now = new Date(tickets.clock.now.getTime() + ms);
    },
  };
}

// Mesmos serviços que o app monta depois do login, sobre a fila real e os servidores falsos.
export function userServicesFor(harness: SyncHarness) {
  const orders = createFakeOrdersGateway(harness.server);
  return {
    fakeOrders: orders,
    services: {
      tickets: harness.service,
      sync: harness.engine,
      ticketSync: createTicketSyncControls(harness.engine),
      orders: createOrderService({
        gateway: orders.gateway,
        sync: {
          flushTicket: (id: string) => harness.engine.flushEntity('ticket', id),
          refresh: () => harness.engine.syncNow({ pull: true }),
        },
        isOnline: harness.connectivity.isOnline,
      }),
    },
  };
}
