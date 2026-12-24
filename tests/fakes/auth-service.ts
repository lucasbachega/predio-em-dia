import type { AuthService, AuthSession, UserId } from '@/features/auth';

export const SESSION: AuthSession = {
  userId: '11111111-1111-4111-8111-111111111111' as UserId,
  email: 'sindica@predio.dev',
  stale: false,
};

export function createFakeAuthService(overrides: Partial<AuthService> = {}): AuthService & {
  emit: (session: AuthSession | null) => void;
} {
  const listeners = new Set<(session: AuthSession | null) => void>();
  return {
    getSession: jest.fn(() => Promise.resolve(null)),
    signIn: jest.fn(() => Promise.resolve({ ok: true as const, value: SESSION })),
    signOut: jest.fn(() => Promise.resolve()),
    pendingChangesCount: jest.fn(() => Promise.resolve(0)),
    onSessionChange: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    emit: (session) => {
      listeners.forEach((listener) => {
        listener(session);
      });
    },
    ...overrides,
  };
}

export function createFakeConnectivity(initial = true) {
  let online = initial;
  const listeners = new Set<(value: boolean) => void>();
  return {
    isOnline: () => online,
    subscribe: (listener: (value: boolean) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set(value: boolean) {
      online = value;
      listeners.forEach((listener) => {
        listener(value);
      });
    },
  };
}
