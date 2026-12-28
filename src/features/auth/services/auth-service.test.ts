import type { AuthGateway } from './auth-gateway';
import { createAuthService } from './auth-service';

function fakeGateway(overrides: Partial<AuthGateway> = {}): AuthGateway {
  return {
    getSession: jest.fn(() => Promise.resolve(null)),
    signIn: jest.fn(),
    signOut: jest.fn(() => Promise.resolve()),
    onSessionChange: jest.fn(() => () => undefined),
    ...overrides,
  };
}

describe('AuthService.signOut', () => {
  it('roda todas as limpezas locais na ordem', async () => {
    const order: string[] = [];
    const service = createAuthService({
      gateway: fakeGateway(),
      pendingChanges: { count: () => Promise.resolve(0) },
      cleanups: [
        () => {
          order.push('cache');
          return Promise.resolve();
        },
        () => {
          order.push('banco');
          return Promise.resolve();
        },
      ],
      logError: jest.fn(),
    });

    await service.signOut();

    expect(order).toEqual(['cache', 'banco']);
  });

  it('limpa os dados locais mesmo se o signOut remoto falhar', async () => {
    const cleanup = jest.fn(() => Promise.resolve());
    const logError = jest.fn();
    const service = createAuthService({
      gateway: fakeGateway({ signOut: () => Promise.reject(new Error('500')) }),
      pendingChanges: { count: () => Promise.resolve(0) },
      cleanups: [cleanup],
      logError,
    });

    await service.signOut();

    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(logError).toHaveBeenCalledTimes(1);
  });

  it('uma limpeza que falha não impede as seguintes', async () => {
    const second = jest.fn(() => Promise.resolve());
    const service = createAuthService({
      gateway: fakeGateway(),
      pendingChanges: { count: () => Promise.resolve(0) },
      cleanups: [() => Promise.reject(new Error('disco cheio')), second],
      logError: jest.fn(),
    });

    await service.signOut();

    expect(second).toHaveBeenCalledTimes(1);
  });

  it('informa quantas alterações ainda não foram enviadas', async () => {
    const service = createAuthService({
      gateway: fakeGateway(),
      pendingChanges: { count: () => Promise.resolve(3) },
      cleanups: [],
      logError: jest.fn(),
    });

    await expect(service.pendingChangesCount()).resolves.toBe(3);
  });
});
