import {
  isAuthApiError,
  isAuthRetryableFetchError,
  type SupabaseClient,
} from '@supabase/supabase-js';
import { z } from 'zod';

import type { KeyValueStore } from '@/lib/supabase';
import type { Brand } from '@/utils/brand';
import { failure, success, type Result } from '@/utils/result';
import { TIMED_OUT, withTimeout } from '@/utils/timeout';

// Login, sessão e logout com o Supabase Auth. As telas usam esta interface pelo AuthProvider
// (e os testes de tela, um fake dela); a sessão em si fica cifrada no `storage`.

export type UserId = Brand<string, 'UserId'>;

export interface AuthSession {
  readonly userId: UserId;
  readonly email: string;
}

export const credentialsSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, { error: 'Informe o e-mail' })
    .pipe(z.email({ error: 'E-mail inválido' })),
  password: z.string().min(1, { error: 'Informe a senha' }),
});

export type CredentialsInput = z.input<typeof credentialsSchema>;
export type Credentials = z.output<typeof credentialsSchema>;

export type SignInError = 'invalid_credentials' | 'network' | 'unexpected';

export interface AuthService {
  readonly getSession: () => Promise<AuthSession | null>;
  readonly signIn: (credentials: Credentials) => Promise<Result<AuthSession, SignInError>>;
  readonly pendingChangesCount: () => Promise<number>;
  readonly signOut: () => Promise<void>;
  readonly onSessionChange: (listener: (session: AuthSession | null) => void) => () => void;
}

export interface AuthServiceDependencies {
  readonly client: Pick<SupabaseClient, 'auth'>;
  readonly storage: KeyValueStore;
  readonly storageKey: string;
  // Alterações ainda na fila: o logout avisa antes de apagá-las.
  readonly countPendingChanges: () => Promise<number>;
  // Para a fila e apaga o banco local e o cache. Roda mesmo se o logout no servidor falhar.
  readonly clearLocalData: () => Promise<void>;
  readonly logError: (message: string, cause: unknown) => void;
  readonly now?: () => number;
  readonly refreshTimeoutMs?: number;
}

const StoredSession = z.object({
  expires_at: z.number().optional(),
  user: z.object({ id: z.string().min(1), email: z.string().optional() }),
});

// Mesma margem do supabase-js: abaixo dela ele tenta renovar o token antes de devolver a sessão.
const REFRESH_MARGIN_MS = 90_000;
const DEFAULT_REFRESH_TIMEOUT_MS = 4_000;

function toAuthSession(user: { readonly id: string; readonly email?: string | undefined }) {
  return { userId: user.id as UserId, email: user.email ?? '' };
}

export function createAuthService({
  client,
  storage,
  storageKey,
  countPendingChanges,
  clearLocalData,
  logError,
  now = Date.now,
  refreshTimeoutMs = DEFAULT_REFRESH_TIMEOUT_MS,
}: AuthServiceDependencies): AuthService {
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
    // guardada, e o auto refresh renova quando a conexão voltar.
    async getSession() {
      const stored = await readStoredSession();
      if (!stored) return null;

      const expiresAtMs = (stored.expires_at ?? 0) * 1000;
      if (expiresAtMs - now() > REFRESH_MARGIN_MS) return toAuthSession(stored.user);

      const result = await withTimeout(client.auth.getSession(), refreshTimeoutMs);
      if (result === TIMED_OUT) return toAuthSession(stored.user);
      if (result.data.session) return toAuthSession(result.data.session.user);
      if (result.error && isAuthRetryableFetchError(result.error)) {
        return toAuthSession(stored.user);
      }
      return null;
    },

    async signIn({ email, password }) {
      try {
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (!error) return success(toAuthSession(data.session.user));
        if (isAuthRetryableFetchError(error)) return failure('network');
        const wrongCredentials =
          isAuthApiError(error) && (error.code === 'invalid_credentials' || error.status === 400);
        return failure(wrongCredentials ? 'invalid_credentials' : 'unexpected');
      } catch {
        return failure('unexpected');
      }
    },

    pendingChangesCount: countPendingChanges,

    // A sessão local sai mesmo sem rede; uma falha no servidor não impede a limpeza local.
    async signOut() {
      try {
        const { error } = await client.auth.signOut({ scope: 'local' });
        // Sem rede, o supabase-js remove a sessão local e devolve erro de rede: isso é sucesso aqui.
        if (error && !isAuthRetryableFetchError(error)) throw error;
        await storage.removeItem(storageKey);
      } catch (cause) {
        logError('signOut remoto falhou; sessão local removida mesmo assim', cause);
      }
      try {
        await clearLocalData();
      } catch (cause) {
        logError('limpeza local no logout falhou', cause);
      }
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
