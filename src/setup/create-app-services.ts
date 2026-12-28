import type { QueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { AppState } from 'react-native';

import { createChangeBus, type ChangeBus } from '@/modules/core/change-bus';
import type { ConnectivityMonitor } from '@/modules/connectivity';

import { connectQueryToDevice, createQueryClient } from './query-client';
import { readRuntimeConfig } from '@/modules/core/env';
import { devLogger } from '@/modules/core/logger';
import {
  createOrderService,
  createSupabaseOrdersGateway,
  type OrderService,
} from '@/features/orders';
import {
  createAuthService,
  createDeviceSessionStorage,
  createSupabaseAuthGateway,
  type AuthService,
} from '@/features/auth';
import {
  createSqliteTicketRepository,
  createTicketService,
  createTicketSyncAdapter,
  createTicketSyncControls,
  TICKET_CREATE_KEYS,
  TICKET_ENTITY,
  ticketsLocalModule,
  type TicketService,
  type TicketSyncControls,
} from '@/features/tickets';
import { createNetInfoConnectivity } from '@/modules/connectivity/netinfo-connectivity';
import { createLocalDatabase } from '@/modules/database';
import { openExpoSqlite } from '@/modules/database/expo-sqlite-executor';
import { AUTH_STORAGE_KEY, createSupabase, type AppSupabaseClient } from '@/modules/api/client';
import { createSupabaseSyncTransport } from '@/modules/api/sync-transport';
import {
  createOutboxStore,
  createSyncEngine,
  syncLocalModule,
  type SyncEngine,
} from '@/modules/offline';

// Serviços que dependem dos dados locais do usuário: só existem depois do login.
export interface UserServices {
  readonly tickets: TicketService;
  readonly sync: SyncEngine;
  readonly ticketSync: TicketSyncControls;
  readonly orders: OrderService;
}

export interface AppServices {
  readonly auth: AuthService;
  readonly changes: ChangeBus;
  readonly connectivity: ConnectivityMonitor;
  readonly openUserServices: (userId: string) => Promise<UserServices>;
  readonly queryClient: QueryClient;
  readonly supabase: AppSupabaseClient;
}

const LOCAL_DATABASE_NAME = 'predio-em-dia.db';

// Composition root: o único lugar que conhece as implementações concretas.
export function createAppServices(): AppServices {
  const config = readRuntimeConfig();
  const sessionStorage = createDeviceSessionStorage();
  const supabase = createSupabase(config, sessionStorage);
  const queryClient = createQueryClient();
  const changes = createChangeBus();
  const localData = createLocalDatabase({
    connect: () => openExpoSqlite(LOCAL_DATABASE_NAME),
    modules: [syncLocalModule, ticketsLocalModule],
    now: Date.now,
  });
  const connectivity = createNetInfoConnectivity();
  connectQueryToDevice(connectivity);
  const transport = createSupabaseSyncTransport(supabase);
  const ordersGateway = createSupabaseOrdersGateway(supabase);
  let activeSync: SyncEngine | null = null;

  const outbox = createOutboxStore({
    newId: randomUUID,
    now: Date.now,
    rules: { [TICKET_ENTITY]: { createKeys: TICKET_CREATE_KEYS } },
  });

  const openUserServices = async (userId: string): Promise<UserServices> => {
    const db = await localData.claimFor(userId);
    const repository = createSqliteTicketRepository();
    const now = () => new Date();
    const sync = createSyncEngine({
      db,
      outbox,
      transport,
      adapters: [createTicketSyncAdapter({ repository, now })],
      connectivity,
      changes,
      refreshSession: async () => {
        const { data, error } = await supabase.auth.refreshSession();
        return error === null && data.session !== null;
      },
      logger: devLogger,
      now: Date.now,
      random: Math.random,
      timers: {
        setTimeout,
        clearTimeout: (handle) => {
          clearTimeout(handle as number);
        },
      },
    });
    activeSync?.stop();
    activeSync = sync;

    return {
      tickets: createTicketService({ db, repository, outbox, changes, newId: randomUUID, now }),
      sync,
      ticketSync: createTicketSyncControls(sync),
      orders: createOrderService({
        gateway: ordersGateway,
        sync: {
          flushTicket: (id) => sync.flushEntity(TICKET_ENTITY, id),
          refresh: () => sync.syncNow({ pull: true }),
        },
        isOnline: connectivity.isOnline,
      }),
    };
  };

  // No logout, a fila para e termina o que estava fazendo antes de os dados serem apagados.
  const stopSyncAndWipe = async () => {
    const sync = activeSync;
    activeSync = null;
    sync?.stop();
    await sync?.idle();
    await localData.wipe();
  };

  const auth = createAuthService({
    gateway: createSupabaseAuthGateway({
      client: supabase,
      storage: sessionStorage,
      storageKey: AUTH_STORAGE_KEY,
    }),
    pendingChanges: { count: async () => outbox.count(await localData.open()) },
    cleanups: [
      () => {
        queryClient.clear();
        return Promise.resolve();
      },
      stopSyncAndWipe,
    ],
    logError: devLogger.error,
  });

  return {
    auth,
    changes,
    connectivity,
    openUserServices,
    queryClient,
    supabase,
  };
}

// Em React Native o supabase-js não sabe quando o app vai para segundo plano.
export function bindAutoRefresh(supabase: AppSupabaseClient): () => void {
  if (AppState.currentState === 'active') void supabase.auth.startAutoRefresh();
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') void supabase.auth.startAutoRefresh();
    else void supabase.auth.stopAutoRefresh();
  });
  return () => {
    subscription.remove();
  };
}
