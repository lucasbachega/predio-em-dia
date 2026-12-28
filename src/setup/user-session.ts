import { createOrderService, type OrderService, type OrdersApi } from '@/features/orders';
import {
  createTicketService,
  createTicketSyncAdapter,
  type TicketService,
} from '@/features/tickets';
import type { ChangeBus } from '@/lib/change-bus';
import type { SqlExecutor } from '@/lib/database';
import type { Logger } from '@/lib/logger';
import type { ConnectivityMonitor } from '@/lib/network';
import {
  createSyncEngine,
  type OutboxStore,
  type SyncEngine,
  type SyncTransport,
  type Timers,
} from '@/lib/offline';

// Tudo o que existe enquanto um usuário está logado: os chamados no banco local dele, a fila que
// os envia e os pedidos. Nasce no login e morre no logout (ver app-services.ts). As telas pegam
// estes serviços com useUserSession().
export interface UserSession {
  readonly tickets: TicketService;
  readonly orders: OrderService;
  // A fila offline: o SignedInGate liga e desliga, as telas leem o status e pedem reenvio.
  readonly sync: SyncEngine;
  // Avisa que o banco local mudou (escrita, envio ou pull) para as telas relerem.
  readonly changes: ChangeBus;
}

export interface UserSessionDependencies {
  readonly db: SqlExecutor;
  readonly outbox: OutboxStore;
  readonly changes: ChangeBus;
  readonly transport: SyncTransport;
  readonly ordersApi: OrdersApi;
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
  ordersApi,
  connectivity,
  refreshSession,
  logger,
  newId,
  now,
  random,
  timers,
  pullLimit,
}: UserSessionDependencies): UserSession {
  const sync = createSyncEngine({
    db,
    outbox,
    transport,
    adapters: [createTicketSyncAdapter({ now })],
    connectivity,
    changes,
    refreshSession,
    logger,
    now: () => now().getTime(),
    random,
    timers,
    ...(pullLimit === undefined ? {} : { pullLimit }),
  });

  return {
    tickets: createTicketService({ db, outbox, changes, newId, now }),
    orders: createOrderService({ api: ordersApi, sync, isOnline: connectivity.isOnline }),
    sync,
    changes,
  };
}
