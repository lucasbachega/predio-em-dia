import { createMemoryStore } from '../../../../tests/fakes/memory-store';
import {
  createFakeAuthFetch,
  makeSession,
  TEST_USER,
  type FakeAuthMode,
} from '../../../../tests/fakes/supabase-auth-server';
import { AUTH_STORAGE_KEY, createSupabase } from '@/infra/supabase/client';

import { createSupabaseAuthGateway } from './supabase-auth-gateway';

const CONFIG = {
  supabaseUrl: 'https://projeto-teste.supabase.co',
  supabasePublishableKey: 'sb_publishable_chave_de_teste_123',
};

function setup(initialMode: FakeAuthMode = 'ok', refreshTimeoutMs = 4_000) {
  let mode = initialMode;
  const storage = createMemoryStore();
  const { fetchImpl, calls } = createFakeAuthFetch(() => mode);
  const client = createSupabase(CONFIG, storage, fetchImpl);
  const gateway = createSupabaseAuthGateway({
    client,
    storage,
    storageKey: AUTH_STORAGE_KEY,
    refreshTimeoutMs,
  });
  return {
    gateway,
    client,
    storage,
    calls,
    setMode: (next: FakeAuthMode) => {
      mode = next;
    },
  };
}

describe('SupabaseAuthGateway (supabase-js real, servidor falso)', () => {
  it('entra e persiste a sessão', async () => {
    const { gateway, storage } = setup();

    const result = await gateway.signIn(TEST_USER.email, 'senha');

    expect(result).toEqual({
      ok: true,
      value: { userId: TEST_USER.id, email: TEST_USER.email, stale: false },
    });
    expect(storage.entries.has(AUTH_STORAGE_KEY)).toBe(true);
  });

  it('credencial errada vira invalid_credentials', async () => {
    const { gateway } = setup('invalid_credentials');
    await expect(gateway.signIn(TEST_USER.email, 'errada')).resolves.toEqual({
      ok: false,
      error: { kind: 'invalid_credentials' },
    });
  });

  it('sem rede no login vira network', async () => {
    const { gateway } = setup('offline');
    await expect(gateway.signIn(TEST_USER.email, 'senha')).resolves.toEqual({
      ok: false,
      error: { kind: 'network' },
    });
  });

  it('sessão válida guardada é lida sem ir à rede', async () => {
    const { gateway, storage, calls } = setup('offline');
    await storage.setItem(AUTH_STORAGE_KEY, JSON.stringify(makeSession(3600)));

    await expect(gateway.getSession()).resolves.toEqual({
      userId: TEST_USER.id,
      email: TEST_USER.email,
      stale: false,
    });
    expect(calls).toHaveLength(0);
  });

  it('offline com token expirado abre na hora e mantém o síndico logado (stale)', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const { gateway, storage, client } = setup('offline', 500);
      await storage.setItem(AUTH_STORAGE_KEY, JSON.stringify(makeSession(-60)));

      const pending = gateway.getSession();
      await jest.advanceTimersByTimeAsync(600);

      await expect(pending).resolves.toEqual({
        userId: TEST_USER.id,
        email: TEST_USER.email,
        stale: true,
      });
      expect(storage.entries.has(AUTH_STORAGE_KEY)).toBe(true);

      // Deixa as novas tentativas do supabase-js terminarem dentro do teste.
      await jest.advanceTimersByTimeAsync(31_000);
      await client.auth.stopAutoRefresh();
    } finally {
      jest.useRealTimers();
    }
  });

  it('online com token expirado renova a sessão', async () => {
    const { gateway, storage } = setup('ok');
    await storage.setItem(AUTH_STORAGE_KEY, JSON.stringify(makeSession(-60)));

    await expect(gateway.getSession()).resolves.toMatchObject({
      userId: TEST_USER.id,
      stale: false,
    });
  });

  it('refresh recusado pelo servidor encerra a sessão', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { gateway, storage } = setup('invalid_credentials');
    await storage.setItem(AUTH_STORAGE_KEY, JSON.stringify(makeSession(-60)));

    await expect(gateway.getSession()).resolves.toBeNull();
  });

  it('sem nada guardado não há sessão', async () => {
    const { gateway } = setup('offline');
    await expect(gateway.getSession()).resolves.toBeNull();
  });

  it('sair offline remove a sessão local sem lançar erro', async () => {
    const { gateway, storage, setMode } = setup('ok');
    await gateway.signIn(TEST_USER.email, 'senha');
    setMode('offline');

    await expect(gateway.signOut()).resolves.toBeUndefined();

    expect(storage.entries.has(AUTH_STORAGE_KEY)).toBe(false);
    await expect(gateway.getSession()).resolves.toBeNull();
  });

  it('avisa quando a sessão muda', async () => {
    const { gateway } = setup('ok');
    const listener = jest.fn();
    const unsubscribe = gateway.onSessionChange(listener);

    await gateway.signIn(TEST_USER.email, 'senha');
    await gateway.signOut();
    unsubscribe();

    expect(listener).toHaveBeenNthCalledWith(1, expect.objectContaining({ userId: TEST_USER.id }));
    expect(listener).toHaveBeenLastCalledWith(null);
  });
});
