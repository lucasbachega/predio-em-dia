import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { Result } from '@/utils/result';

import type { AuthService } from '../services/auth-service';
import type { SignInError } from '../services/ports';
import type { AuthSession } from '../model/session';
import type { Credentials } from '../model/credentials';

export type AuthState =
  | { readonly status: 'loading' }
  | { readonly status: 'signedOut' }
  | { readonly status: 'signedIn'; readonly session: AuthSession };

interface AuthContextValue {
  readonly state: AuthState;
  readonly signIn: (credentials: Credentials) => Promise<Result<AuthSession, SignInError>>;
  readonly signOut: () => Promise<void>;
  readonly pendingChangesCount: () => Promise<number>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const toState = (session: AuthSession | null): AuthState =>
  session ? { status: 'signedIn', session } : { status: 'signedOut' };

export function AuthProvider({
  service,
  children,
}: {
  readonly service: AuthService;
  readonly children: ReactNode;
}): React.JSX.Element {
  const [state, setState] = useState<AuthState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    let receivedChange = false;

    const unsubscribe = service.onSessionChange((session) => {
      receivedChange = true;
      if (active) setState(toState(session));
    });

    service
      .getSession()
      .then((session) => {
        if (active && !receivedChange) setState(toState(session));
      })
      .catch(() => {
        if (active && !receivedChange) setState({ status: 'signedOut' });
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [service]);

  const value = useMemo<AuthContextValue>(
    () => ({
      state,
      async signIn(credentials) {
        const result = await service.signIn(credentials);
        if (result.ok) setState({ status: 'signedIn', session: result.value });
        return result;
      },
      async signOut() {
        await service.signOut();
        setState({ status: 'signedOut' });
      },
      pendingChangesCount: () => service.pendingChangesCount(),
    }),
    [service, state],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth precisa estar dentro de <AuthProvider>');
  return value;
}

export function useSession(): AuthSession {
  const { state } = useAuth();
  if (state.status !== 'signedIn') throw new Error('useSession usado fora de uma rota protegida');
  return state.session;
}
