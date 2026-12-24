import { QueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { AppState } from 'react-native';

import { createChangeBus, type ChangeBus } from '@/core/change-bus';
import type { ConnectivityMonitor } from '@/core/connectivity';
import { readRuntimeConfig } from '@/core/env';
import { devLogger } from '@/core/logger';
import {
  createAuthService,
  createDeviceSessionStorage,
  createSupabaseAuthGateway,
  type AuthService,
} from '@/features/auth';
import {
  createSqliteTicketRepository,
  createTicketService,
  TICKET_CREATE_KEYS,
  TICKET_ENTITY,
  ticketsLocalModule,
  type TicketService,
} from '@/features/tickets';
import { createNetInfoConnectivity } from '@/infra/network/netinfo-connectivity';
import { createLocalDatabase } from '@/infra/sqlite';
import { openExpoSqlite } from '@/infra/sqlite/expo-sqlite-executor';
import { AUTH_STORAGE_KEY, createSupabase, type AppSupabaseClient } from '@/infra/supabase/client';
import { createOutboxStore, outboxLocalModule } from '@/sync';

// Serviços que dependem dos dados locais do usuário: só existem depois do login.
export interface UserServices {
  readonly tickets: TicketService;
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
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
  });
  const changes = createChangeBus();
  const localData = createLocalDatabase({
    connect: () => openExpoSqlite(LOCAL_DATABASE_NAME),
    modules: [outboxLocalModule, ticketsLocalModule],
    now: Date.now,
  });
  const outbox = createOutboxStore({
    newId: randomUUID,
    now: Date.now,
    rules: { [TICKET_ENTITY]: { createKeys: TICKET_CREATE_KEYS } },
  });

  const openUserServices = async (userId: string): Promise<UserServices> => {
    const db = await localData.claimFor(userId);
    return {
      tickets: createTicketService({
        db,
        repository: createSqliteTicketRepository(),
        outbox,
        changes,
        newId: randomUUID,
        now: () => new Date(),
      }),
    };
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
      localData.wipe,
    ],
    logError: devLogger.error,
  });

  return {
    auth,
    changes,
    connectivity: createNetInfoConnectivity(),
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
