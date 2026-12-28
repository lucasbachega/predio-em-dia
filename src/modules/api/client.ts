import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import type { KeyValueStore } from '@/modules/core/key-value-store';
import type { RuntimeConfig } from '@/modules/core/env';

import type { Database } from './database.types';

export type AppSupabaseClient = SupabaseClient<Database>;

// Chave fixa: não depende do formato da URL (local, homologação ou produção).
export const AUTH_STORAGE_KEY = 'predio-em-dia.auth';

export function createSupabase(
  config: RuntimeConfig,
  storage: KeyValueStore,
  fetchImpl?: typeof fetch,
): AppSupabaseClient {
  return createClient<Database>(config.supabaseUrl, config.supabasePublishableKey, {
    auth: {
      storage,
      storageKey: AUTH_STORAGE_KEY,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
    global: fetchImpl ? { fetch: fetchImpl } : {},
  });
}
