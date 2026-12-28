import type { Result } from '@/utils/result';

import type { AuthSession } from '../model/session';
import type { Credentials } from '../model/credentials';

import type { AuthGateway, SignInError } from './ports';

// Limpezas locais ao sair (cache de queries, banco local, fila). Cada módulo registra a sua.
export type SignOutCleanup = () => Promise<void>;

export interface PendingChangesCounter {
  readonly count: () => Promise<number>;
}

export interface AuthServiceDependencies {
  readonly gateway: AuthGateway;
  readonly pendingChanges: PendingChangesCounter;
  readonly cleanups: readonly SignOutCleanup[];
  readonly logError: (message: string, cause: unknown) => void;
}

export interface AuthService {
  readonly getSession: () => Promise<AuthSession | null>;
  readonly signIn: (credentials: Credentials) => Promise<Result<AuthSession, SignInError>>;
  readonly pendingChangesCount: () => Promise<number>;
  readonly signOut: () => Promise<void>;
  readonly onSessionChange: (listener: (session: AuthSession | null) => void) => () => void;
}

export function createAuthService({
  gateway,
  pendingChanges,
  cleanups,
  logError,
}: AuthServiceDependencies): AuthService {
  return {
    getSession: () => gateway.getSession(),
    signIn: ({ email, password }) => gateway.signIn(email, password),
    pendingChangesCount: () => pendingChanges.count(),
    onSessionChange: (listener) => gateway.onSessionChange(listener),

    // A sessão local sai mesmo sem rede; uma limpeza que falha não impede as outras.
    async signOut() {
      try {
        await gateway.signOut();
      } catch (cause) {
        logError('signOut remoto falhou; sessão local removida mesmo assim', cause);
      }
      for (const cleanup of cleanups) {
        try {
          await cleanup();
        } catch (cause) {
          logError('limpeza local no logout falhou', cause);
        }
      }
    },
  };
}
