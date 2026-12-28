import type { Result } from '@/utils/result';

import type { AuthSession } from '../model/session';

export type SignInError =
  | { readonly kind: 'invalid_credentials' }
  | { readonly kind: 'network' }
  | { readonly kind: 'unexpected'; readonly message: string };

export interface AuthGateway {
  readonly getSession: () => Promise<AuthSession | null>;
  readonly signIn: (email: string, password: string) => Promise<Result<AuthSession, SignInError>>;
  readonly signOut: () => Promise<void>;
  readonly onSessionChange: (listener: (session: AuthSession | null) => void) => () => void;
}
