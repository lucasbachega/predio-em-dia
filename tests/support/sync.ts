import type { SyncEngine } from '@/modules/offline';
import { createUserSession, type UserSession } from '@/setup/user-session';

import { createFakeConnectivity } from '../fakes/auth-service';
import { createFakeOrdersGateway } from '../fakes/orders-gateway';
import { createFakeSyncServer, type FakeSyncServer } from '../fakes/sync-server';

import { createManualTimers, createTicketsHarness, type TicketsHarness } from './tickets';

export interface SyncHarness extends TicketsHarness {
  readonly engine: SyncEngine;
  readonly session: UserSession;
  readonly fakeOrders: ReturnType<typeof createFakeOrdersGateway>;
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

  const fakeOrders = createFakeOrdersGateway(server);

  // A mesma montagem do app (setup/user-session.ts), com os fakes no lugar do Supabase e do relógio.
  const session = createUserSession({
    db: tickets.db,
    outbox: tickets.outbox,
    changes: tickets.changes,
    transport: server.transport,
    ordersGateway: fakeOrders.gateway,
    connectivity,
    refreshSession,
    logger,
    newId: tickets.newId,
    now: () => tickets.clock.now,
    random: () => 0.5,
    timers: timers.timers,
    pullLimit,
  });

  return {
    ...tickets,
    service: session.tickets,
    engine: session.sync,
    session,
    fakeOrders,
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

// Os serviços que as telas recebem depois do login, sobre a fila real e os servidores falsos.
export function userServicesFor(harness: SyncHarness) {
  return { services: harness.session, fakeOrders: harness.fakeOrders };
}
