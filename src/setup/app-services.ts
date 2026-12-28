import type { QueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { AppState } from 'react-native';

import { createAuthService, createDeviceSessionStorage, type AuthService } from '@/features/auth';
import { createSupabaseOrdersGateway } from '@/features/orders';
import { TICKET_CREATE_KEYS, TICKET_ENTITY, ticketsLocalModule } from '@/features/tickets';
import { AUTH_STORAGE_KEY, createSupabase, type AppSupabaseClient } from '@/modules/api/client';
import { createSupabaseSyncTransport } from '@/modules/api/sync-transport';
import {
  bindFocusManager,
  bindOnlineManager,
  type ConnectivityMonitor,
} from '@/modules/connectivity';
import { createNetInfoConnectivity } from '@/modules/connectivity/netinfo-connectivity';
import { createChangeBus } from '@/modules/core/change-bus';
import { readRuntimeConfig } from '@/modules/core/env';
import { devLogger } from '@/modules/core/logger';
import { createLocalDatabase } from '@/modules/database';
import { openExpoSqlite } from '@/modules/database/expo-sqlite-executor';
import { createOutboxStore, syncLocalModule } from '@/modules/offline';

import { createQueryClient } from './query-client';
import { createUserSession, type UserSession } from './user-session';

// O único lugar que conhece as implementações concretas (Supabase, expo-sqlite, NetInfo).
// Aqui fica o que vive o app inteiro; o que é de cada login fica em user-session.ts.

export interface AppServices {
  readonly auth: AuthService;
  readonly queryClient: QueryClient;
  // Abre o banco local do usuário e monta a sessão dele. Uma sessão anterior é parada.
  readonly openUserSession: (userId: string) => Promise<UserSession>;
  // Liga o app à rede e ao ciclo de vida do aparelho. Devolve a função que desliga.
  readonly connectToDevice: () => () => void;
}

const LOCAL_DATABASE_NAME = 'predio-em-dia.db';

export function createAppServices(): AppServices {
  const config = readRuntimeConfig();
  const sessionStorage = createDeviceSessionStorage();
  const supabase = createSupabase(config, sessionStorage);
  const queryClient = createQueryClient();
  const connectivity = createNetInfoConnectivity();
  const localData = createLocalDatabase({
    connect: () => openExpoSqlite(LOCAL_DATABASE_NAME),
    modules: [syncLocalModule, ticketsLocalModule],
    now: Date.now,
  });
  const outbox = createOutboxStore({
    newId: randomUUID,
    now: Date.now,
    rules: { [TICKET_ENTITY]: { createKeys: TICKET_CREATE_KEYS } },
  });
  let session: UserSession | null = null;

  async function openUserSession(userId: string): Promise<UserSession> {
    const db = await localData.claimFor(userId);
    session?.sync.stop();
    session = createUserSession({
      db,
      outbox,
      changes: createChangeBus(),
      transport: createSupabaseSyncTransport(supabase),
      ordersGateway: createSupabaseOrdersGateway(supabase),
      connectivity,
      refreshSession: async () => {
        const { data, error } = await supabase.auth.refreshSession();
        return error === null && data.session !== null;
      },
      logger: devLogger,
      newId: randomUUID,
      now: () => new Date(),
      random: Math.random,
      timers: {
        setTimeout,
        clearTimeout: (handle) => {
          clearTimeout(handle as number);
        },
      },
    });
    return session;
  }

  // No logout, a fila para e termina o que estava fazendo antes de os dados serem apagados.
  // O cache sai por último, para nenhuma releitura no meio do caminho trazer dados de volta.
  async function closeUserSession(): Promise<void> {
    const closing = session;
    session = null;
    closing?.sync.stop();
    await closing?.sync.idle();
    await localData.wipe();
    queryClient.clear();
  }

  const auth = createAuthService({
    client: supabase,
    storage: sessionStorage,
    storageKey: AUTH_STORAGE_KEY,
    countPendingChanges: async () => outbox.count(await localData.open()),
    clearLocalData: closeUserSession,
    logError: devLogger.error,
  });

  return {
    auth,
    queryClient,
    openUserSession,
    connectToDevice: () => connectToDevice(supabase, connectivity),
  };
}

// O TanStack Query passa a saber quando há rede e quando o app está na frente, e o supabase-js
// só renova o token com o app na frente (em React Native ele não percebe isso sozinho).
function connectToDevice(
  supabase: AppSupabaseClient,
  connectivity: ConnectivityMonitor,
): () => void {
  bindOnlineManager(connectivity);
  const unbindFocus = bindFocusManager();
  if (AppState.currentState === 'active') void supabase.auth.startAutoRefresh();
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') void supabase.auth.startAutoRefresh();
    else void supabase.auth.stopAutoRefresh();
  });
  return () => {
    unbindFocus();
    subscription.remove();
  };
}
