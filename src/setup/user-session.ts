import type { ChangeBus } from '@/modules/core/change-bus';
import type { ConnectivityMonitor } from '@/modules/connectivity';
import type { Logger } from '@/modules/core/logger';
import type { SqlExecutor } from '@/modules/database';
import {
  createSyncEngine,
  type OutboxStore,
  type SyncEngine,
  type SyncTransport,
  type Timers,
} from '@/modules/offline';
import { createOrderService, type OrderService, type OrdersGateway } from '@/features/orders';
import {
  createSqliteTicketRepository,
  createTicketService,
  createTicketSyncAdapter,
  createTicketSyncControls,
  TICKET_ENTITY,
  type TicketService,
  type TicketSyncControls,
} from '@/features/tickets';

// Tudo o que existe enquanto um usuário está logado: os chamados no banco local dele, a fila que
// os envia e os pedidos. Nasce no login e morre no logout (ver app-services.ts).
export interface UserSession {
  readonly tickets: TicketService;
  readonly ticketSync: TicketSyncControls;
  readonly orders: OrderService;
  // A fila em si: o SignedInGate liga e desliga, as telas usam o ticketSync.
  readonly sync: SyncEngine;
  // Avisa as telas que o banco local mudou (escrita, envio ou pull).
  readonly changes: ChangeBus;
}

export interface UserSessionDependencies {
  readonly db: SqlExecutor;
  readonly outbox: OutboxStore;
  readonly changes: ChangeBus;
  readonly transport: SyncTransport;
  readonly ordersGateway: OrdersGateway;
  readonly connectivity: ConnectivityMonitor;
  // Tenta renovar a sessão do Supabase depois de um 401; true se conseguiu.
  readonly refreshSession: () => Promise<boolean>;
  readonly logger: Logger;
  readonly newId: () => string;
  readonly now: () => Date;
  readonly random: () => number;
  readonly timers: Timers;
  readonly pullLimit?: number;
}

// Função pura: o app passa as implementações reais e os testes passam os fakes.
export function createUserSession({
  db,
  outbox,
  changes,
  transport,
  ordersGateway,
  connectivity,
  refreshSession,
  logger,
  newId,
  now,
  random,
  timers,
  pullLimit,
}: UserSessionDependencies): UserSession {
  const repository = createSqliteTicketRepository();
  const sync = createSyncEngine({
    db,
    outbox,
    transport,
    adapters: [createTicketSyncAdapter({ repository, now })],
    connectivity,
    changes,
    refreshSession,
    logger,
    now: () => now().getTime(),
    random,
    timers,
    ...(pullLimit === undefined ? {} : { pullLimit }),
  });
  const ticketSync = createTicketSyncControls(sync);

  return {
    tickets: createTicketService({ db, repository, outbox, changes, newId, now }),
    ticketSync,
    orders: createOrderService({
      gateway: ordersGateway,
      sync: {
        flushTicket: (ticketId) => sync.flushEntity(TICKET_ENTITY, ticketId),
        refresh: ticketSync.refresh,
      },
      isOnline: connectivity.isOnline,
    }),
    sync,
    changes,
  };
}
