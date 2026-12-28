import {
  isAuthApiError,
  isAuthRetryableFetchError,
  type SupabaseClient,
} from '@supabase/supabase-js';
import { z } from 'zod';

import type { KeyValueStore } from '@/modules/core/key-value-store';
import { err, ok } from '@/modules/core/result';

import type { AuthGateway } from '../services/auth-gateway';
import type { AuthSession, UserId } from '../model';

const StoredSession = z.object({
  expires_at: z.number().optional(),
  user: z.object({ id: z.string().min(1), email: z.string().optional() }),
});

// Mesma margem do supabase-js: abaixo dela ele tenta renovar o token antes de devolver a sessão.
const REFRESH_MARGIN_MS = 90_000;
const DEFAULT_REFRESH_TIMEOUT_MS = 4_000;

const TIMED_OUT = Symbol('timed-out');

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | typeof TIMED_OUT> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      resolve(TIMED_OUT);
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}

interface SessionUser {
  readonly id: string;
  readonly email?: string | undefined;
}

function toAuthSession(user: SessionUser, stale = false): AuthSession {
  return { userId: user.id as UserId, email: user.email ?? '', stale };
}

export interface SupabaseAuthGatewayDeps {
  readonly client: Pick<SupabaseClient, 'auth'>;
  readonly storage: KeyValueStore;
  readonly storageKey: string;
  readonly now?: () => number;
  readonly refreshTimeoutMs?: number;
}

export function createSupabaseAuthGateway({
  client,
  storage,
  storageKey,
  now = Date.now,
  refreshTimeoutMs = DEFAULT_REFRESH_TIMEOUT_MS,
}: SupabaseAuthGatewayDeps): AuthGateway {
  async function readStoredSession(): Promise<z.infer<typeof StoredSession> | null> {
    const raw = await storage.getItem(storageKey);
    if (raw === null) return null;
    try {
      const parsed = StoredSession.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  }

  return {
    // Leitura local primeiro. Com o token vencendo, o supabase-js tenta renovar por até 30 s
    // quando não há rede, e sem renovação responde "sem sessão" embora a sessão continue salva.
    // Aqui o app abre na hora: com rede, renova; sem rede ou sem resposta, segue com a sessão
    // marcada como "stale", e o auto refresh renova quando a conexão voltar.
    async getSession() {
      const stored = await readStoredSession();
      if (!stored) return null;

      const expiresAtMs = (stored.expires_at ?? 0) * 1000;
      if (expiresAtMs - now() > REFRESH_MARGIN_MS) return toAuthSession(stored.user);

      const result = await withTimeout(client.auth.getSession(), refreshTimeoutMs);
      if (result === TIMED_OUT) return toAuthSession(stored.user, true);
      if (result.data.session) return toAuthSession(result.data.session.user);
      if (result.error && isAuthRetryableFetchError(result.error)) {
        return toAuthSession(stored.user, true);
      }
      return null;
    },

    async signIn(email, password) {
      try {
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) {
          if (isAuthRetryableFetchError(error)) return err({ kind: 'network' });
          if (
            isAuthApiError(error) &&
            (error.code === 'invalid_credentials' || error.status === 400)
          ) {
            return err({ kind: 'invalid_credentials' });
          }
          return err({ kind: 'unexpected', message: error.message });
        }
        return ok(toAuthSession(data.session.user));
      } catch (cause) {
        return err({
          kind: 'unexpected',
          message: cause instanceof Error ? cause.message : 'erro',
        });
      }
    },

    async signOut() {
      const { error } = await client.auth.signOut({ scope: 'local' });
      // Sem rede, o supabase-js remove a sessão local e devolve erro de rede: isso é sucesso aqui.
      if (error && !isAuthRetryableFetchError(error)) throw error;
      await storage.removeItem(storageKey);
    },

    onSessionChange(listener) {
      const { data } = client.auth.onAuthStateChange((event, session) => {
        if (event === 'INITIAL_SESSION') return;
        listener(session ? toAuthSession(session.user) : null);
      });
      return () => {
        data.subscription.unsubscribe();
      };
    },
  };
}
