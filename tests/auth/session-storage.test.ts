import { createMemoryStore } from '@tests/fakes/memory-store';
import { createNodeCipher } from '@tests/fakes/node-cipher';

import { createEncryptedSessionStorage } from '@/features/auth/data/encrypted-session-storage';

const KEY = 'predio-em-dia.auth';
const SESSION = JSON.stringify({
  access_token: 'token-secreto',
  user: { id: 'u1', email: 'a@b.dev', user_metadata: { name: 'Síndica Conceição' } },
});

function setup() {
  const keyStore = createMemoryStore();
  const dataStore = createMemoryStore();
  const storage = createEncryptedSessionStorage({
    keyStore,
    dataStore,
    cipher: createNodeCipher(),
  });
  return { keyStore, dataStore, storage };
}

describe('encryptedSessionStorage', () => {
  it('grava e lê a mesma sessão, com acentos', async () => {
    const { storage } = setup();
    await storage.setItem(KEY, SESSION);
    await expect(storage.getItem(KEY)).resolves.toBe(SESSION);
  });

  it('o armazenamento comum nunca vê o texto da sessão', async () => {
    const { storage, dataStore } = setup();
    await storage.setItem(KEY, SESSION);
    expect(dataStore.entries.get(KEY)).not.toContain('token-secreto');
  });

  it('o Keychain guarda só a chave, e uma nova a cada gravação', async () => {
    const { storage, keyStore } = setup();
    await storage.setItem(KEY, SESSION);
    const first = keyStore.entries.get(KEY);
    expect(first).toMatch(/^[0-9a-f]{64}$/);

    await storage.setItem(KEY, SESSION);
    expect(keyStore.entries.get(KEY)).not.toBe(first);
  });

  it('remover apaga a chave e o conteúdo', async () => {
    const { storage, keyStore, dataStore } = setup();
    await storage.setItem(KEY, SESSION);
    await storage.removeItem(KEY);

    expect(keyStore.entries.has(KEY)).toBe(false);
    expect(dataStore.entries.has(KEY)).toBe(false);
    await expect(storage.getItem(KEY)).resolves.toBeNull();
  });

  it('conteúdo alterado, sem chave ou com chave trocada vira "sem sessão"', async () => {
    const { storage, keyStore, dataStore } = setup();
    await storage.setItem(KEY, SESSION);
    dataStore.entries.set(KEY, 'conteudo-alterado');
    await expect(storage.getItem(KEY)).resolves.toBeNull();

    await storage.setItem(KEY, SESSION);
    keyStore.entries.set(KEY, 'ab'.repeat(32));
    await expect(storage.getItem(KEY)).resolves.toBeNull();

    await storage.setItem(KEY, SESSION);
    keyStore.entries.delete(KEY);
    await expect(storage.getItem(KEY)).resolves.toBeNull();
  });
});
