import { createMemoryStore } from '@tests/fakes/memory-store';
import {
  createFakeAuthFetch,
  makeSession,
  TEST_USER,
  type FakeAuthMode,
} from '@tests/fakes/supabase-auth-server';
import { AUTH_STORAGE_KEY, createSupabase } from '@/modules/api/client';

import {
  createAuthService,
  type AuthServiceDependencies,
} from '@/features/auth/services/auth-service';

const CONFIG = {
  supabaseUrl: 'https://projeto-teste.supabase.co',
  supabasePublishableKey: 'chave-publica-falsa-para-testes',
};

const CREDENTIALS = { email: TEST_USER.email, password: 'senha' };

function setup(initialMode: FakeAuthMode = 'ok', overrides: Partial<AuthServiceDependencies> = {}) {
  let mode = initialMode;
  const storage = createMemoryStore();
  const { fetchImpl, calls } = createFakeAuthFetch(() => mode);
  const client = createSupabase(CONFIG, storage, fetchImpl);
  const clearLocalData = jest.fn(() => Promise.resolve());
  const logError = jest.fn();
  const service = createAuthService({
    client,
    storage,
    storageKey: AUTH_STORAGE_KEY,
    countPendingChanges: () => Promise.resolve(0),
    clearLocalData,
    logError,
    ...overrides,
  });
  return {
    service,
    client,
    storage,
    calls,
    clearLocalData,
    logError,
    setMode: (next: FakeAuthMode) => {
      mode = next;
    },
  };
}

describe('AuthService (supabase-js real, servidor falso)', () => {
  it('entra e persiste a sessão', async () => {
    const { service, storage } = setup();

    const result = await service.signIn(CREDENTIALS);

    expect(result).toEqual({
      ok: true,
      value: { userId: TEST_USER.id, email: TEST_USER.email },
    });
    expect(storage.entries.has(AUTH_STORAGE_KEY)).toBe(true);
  });

  it('credencial errada vira invalid_credentials', async () => {
    const { service } = setup('invalid_credentials');
    await expect(service.signIn({ ...CREDENTIALS, password: 'errada' })).resolves.toEqual({
      ok: false,
      error: 'invalid_credentials',
    });
  });

  it('sem rede no login vira network', async () => {
    const { service } = setup('offline');
    await expect(service.signIn(CREDENTIALS)).resolves.toEqual({ ok: false, error: 'network' });
  });

  it('sessão válida guardada é lida sem ir à rede', async () => {
    const { service, storage, calls } = setup('offline');
    await storage.setItem(AUTH_STORAGE_KEY, JSON.stringify(makeSession(3600)));

    await expect(service.getSession()).resolves.toEqual({
      userId: TEST_USER.id,
      email: TEST_USER.email,
    });
    expect(calls).toHaveLength(0);
  });

  it('offline com token expirado abre na hora e mantém o síndico logado', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const { service, storage, client } = setup('offline', { refreshTimeoutMs: 500 });
      await storage.setItem(AUTH_STORAGE_KEY, JSON.stringify(makeSession(-60)));

      const pending = service.getSession();
      await jest.advanceTimersByTimeAsync(600);

      await expect(pending).resolves.toEqual({ userId: TEST_USER.id, email: TEST_USER.email });
      expect(storage.entries.has(AUTH_STORAGE_KEY)).toBe(true);

      // Deixa as novas tentativas do supabase-js terminarem dentro do teste.
      await jest.advanceTimersByTimeAsync(31_000);
      await client.auth.stopAutoRefresh();
    } finally {
      jest.useRealTimers();
    }
  });

  it('online com token expirado renova a sessão', async () => {
    const { service, storage } = setup('ok');
    await storage.setItem(AUTH_STORAGE_KEY, JSON.stringify(makeSession(-60)));

    await expect(service.getSession()).resolves.toEqual({
      userId: TEST_USER.id,
      email: TEST_USER.email,
    });
  });

  it('refresh recusado pelo servidor encerra a sessão', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { service, storage } = setup('invalid_credentials');
    await storage.setItem(AUTH_STORAGE_KEY, JSON.stringify(makeSession(-60)));

    await expect(service.getSession()).resolves.toBeNull();
  });

  it('sem nada guardado não há sessão', async () => {
    const { service } = setup('offline');
    await expect(service.getSession()).resolves.toBeNull();
  });

  it('avisa quando a sessão muda', async () => {
    const { service } = setup('ok');
    const listener = jest.fn();
    const unsubscribe = service.onSessionChange(listener);

    await service.signIn(CREDENTIALS);
    await service.signOut();
    unsubscribe();

    expect(listener).toHaveBeenNthCalledWith(1, expect.objectContaining({ userId: TEST_USER.id }));
    expect(listener).toHaveBeenLastCalledWith(null);
  });

  it('informa quantas alterações ainda não foram enviadas', async () => {
    const { service } = setup('ok', { countPendingChanges: () => Promise.resolve(3) });
    await expect(service.pendingChangesCount()).resolves.toBe(3);
  });
});

describe('AuthService.signOut', () => {
  it('remove a sessão e apaga os dados locais', async () => {
    const { service, storage, clearLocalData } = setup('ok');
    await service.signIn(CREDENTIALS);

    await service.signOut();

    expect(storage.entries.has(AUTH_STORAGE_KEY)).toBe(false);
    expect(clearLocalData).toHaveBeenCalledTimes(1);
  });

  it('sair offline remove a sessão local sem lançar erro', async () => {
    const { service, storage, setMode, logError } = setup('ok');
    await service.signIn(CREDENTIALS);
    setMode('offline');

    await expect(service.signOut()).resolves.toBeUndefined();

    expect(storage.entries.has(AUTH_STORAGE_KEY)).toBe(false);
    await expect(service.getSession()).resolves.toBeNull();
    expect(logError).not.toHaveBeenCalled();
  });

  it('apaga os dados locais mesmo se o logout no servidor falhar', async () => {
    const { service, client, clearLocalData, logError } = setup('ok');
    jest.spyOn(client.auth, 'signOut').mockRejectedValue(new Error('500'));

    await service.signOut();

    expect(clearLocalData).toHaveBeenCalledTimes(1);
    expect(logError).toHaveBeenCalledTimes(1);
  });

  it('uma falha ao apagar os dados locais é registrada e não lança', async () => {
    const { service, logError } = setup('ok', {
      clearLocalData: () => Promise.reject(new Error('disco cheio')),
    });

    await expect(service.signOut()).resolves.toBeUndefined();
    expect(logError).toHaveBeenCalledWith('limpeza local no logout falhou', expect.any(Error));
  });
});
