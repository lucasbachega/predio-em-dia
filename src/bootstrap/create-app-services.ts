import { QueryClient } from '@tanstack/react-query';
import { AppState } from 'react-native';

import type { ConnectivityMonitor } from '@/core/connectivity';
import { readRuntimeConfig } from '@/core/env';
import { devLogger } from '@/core/logger';
import {
  createAuthService,
  createDeviceSessionStorage,
  createSupabaseAuthGateway,
  type AuthService,
} from '@/features/auth';
import { createNetInfoConnectivity } from '@/infra/network/netinfo-connectivity';
import { AUTH_STORAGE_KEY, createSupabase, type AppSupabaseClient } from '@/infra/supabase/client';

export interface AppServices {
  readonly auth: AuthService;
  readonly connectivity: ConnectivityMonitor;
  readonly queryClient: QueryClient;
  readonly supabase: AppSupabaseClient;
}

// Composition root: o único lugar que conhece as implementações concretas.
export function createAppServices(): AppServices {
  const config = readRuntimeConfig();
  const sessionStorage = createDeviceSessionStorage();
  const supabase = createSupabase(config, sessionStorage);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
  });

  const auth = createAuthService({
    gateway: createSupabaseAuthGateway({
      client: supabase,
      storage: sessionStorage,
      storageKey: AUTH_STORAGE_KEY,
    }),
    // A fila offline (Etapa 5) passa a informar as pendências reais.
    pendingChanges: { count: () => Promise.resolve(0) },
    cleanups: [
      () => {
        queryClient.clear();
        return Promise.resolve();
      },
    ],
    logError: devLogger.error,
  });

  return { auth, connectivity: createNetInfoConnectivity(), queryClient, supabase };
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
