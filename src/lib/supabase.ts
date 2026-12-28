import { z } from 'zod';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import type { Database } from './database.types';

const RuntimeConfigSchema = z.object({
  supabaseUrl: z.url({ error: 'EXPO_PUBLIC_SUPABASE_URL ausente ou inválida' }),
  supabasePublishableKey: z
    .string({ error: 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ausente' })
    .min(20, { error: 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY inválida' }),
});

export type RuntimeConfig = z.infer<typeof RuntimeConfigSchema>;

// O Expo só embute variáveis EXPO_PUBLIC_* lidas por nome; por isso o objeto é montado campo a campo.
export function readRuntimeConfig(): RuntimeConfig {
  const parsed = RuntimeConfigSchema.safeParse({
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
    supabasePublishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => issue.message).join('; ');
    throw new Error(`Configuração inválida: ${problems}. Veja .env.example.`);
  }
  return parsed.data;
}

export interface KeyValueStore {
  readonly getItem: (key: string) => Promise<string | null>;
  readonly setItem: (key: string, value: string) => Promise<void>;
  readonly removeItem: (key: string) => Promise<void>;
}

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
