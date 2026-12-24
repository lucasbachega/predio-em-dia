import { randomBytes } from 'node:crypto';

import { createMemoryStore } from '../../../../tests/fakes/memory-store';

import { createSecureSessionStorage } from './secure-session-storage';

const KEY = 'predio-em-dia.auth';
const SESSION = JSON.stringify({
  access_token: 'token-secreto',
  user: { id: 'u1', email: 'a@b.dev' },
});

function setup() {
  const keyStore = createMemoryStore();
  const blobStore = createMemoryStore();
  const storage = createSecureSessionStorage({
    keyStore,
    blobStore,
    randomBytes: (length) => new Uint8Array(randomBytes(length)),
  });
  return { keyStore, blobStore, storage };
}

describe('secureSessionStorage', () => {
  it('grava e lê a mesma sessão', async () => {
    const { storage } = setup();
    await storage.setItem(KEY, SESSION);
    await expect(storage.getItem(KEY)).resolves.toBe(SESSION);
  });

  it('o armazenamento comum nunca vê o texto da sessão', async () => {
    const { storage, blobStore } = setup();
    await storage.setItem(KEY, SESSION);

    const stored = blobStore.entries.get(KEY) ?? '';
    expect(stored).not.toContain('token-secreto');
    expect(stored).toMatch(/^[0-9a-f]+$/);
  });

  it('o Keychain guarda só a chave de 32 bytes', async () => {
    const { storage, keyStore } = setup();
    await storage.setItem(KEY, SESSION);
    expect(keyStore.entries.get(KEY)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('usa uma chave nova a cada gravação', async () => {
    const { storage, keyStore } = setup();
    await storage.setItem(KEY, SESSION);
    const first = keyStore.entries.get(KEY);
    await storage.setItem(KEY, SESSION);
    expect(keyStore.entries.get(KEY)).not.toBe(first);
  });

  it('remover apaga a chave e o conteúdo', async () => {
    const { storage, keyStore, blobStore } = setup();
    await storage.setItem(KEY, SESSION);
    await storage.removeItem(KEY);

    expect(keyStore.entries.has(KEY)).toBe(false);
    expect(blobStore.entries.has(KEY)).toBe(false);
    await expect(storage.getItem(KEY)).resolves.toBeNull();
  });

  it('conteúdo corrompido ou sem chave vira "sem sessão" em vez de quebrar', async () => {
    const { storage, keyStore, blobStore } = setup();
    await storage.setItem(KEY, SESSION);

    blobStore.entries.set(KEY, 'zz-isto-nao-e-hex');
    await expect(storage.getItem(KEY)).resolves.toBeNull();

    await storage.setItem(KEY, SESSION);
    keyStore.entries.delete(KEY);
    await expect(storage.getItem(KEY)).resolves.toBeNull();
  });

  it('chave trocada não decifra a sessão', async () => {
    const { storage, keyStore } = setup();
    await storage.setItem(KEY, SESSION);
    keyStore.entries.set(KEY, 'ab'.repeat(32));
    await expect(storage.getItem(KEY)).resolves.toBeNull();
  });
});
