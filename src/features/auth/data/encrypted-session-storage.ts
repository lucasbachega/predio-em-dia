import type { KeyValueStore } from '@/modules/core/key-value-store';

// A sessão do Supabase passa de 2 KB e o Keychain/Keystore pode recusar valores desse tamanho.
// Então guardamos duas coisas: a chave de cifra (pequena) no Keychain/Keystore e a sessão já
// cifrada no armazenamento comum. Sem a chave, o que está no armazenamento comum não serve para nada.

export interface SessionCipher {
  readonly createKey: () => Promise<string>;
  readonly encrypt: (text: string, key: string) => Promise<string>;
  // Rejeita se a chave estiver errada ou o conteúdo tiver sido alterado.
  readonly decrypt: (encrypted: string, key: string) => Promise<string>;
}

interface EncryptedSessionStorageDependencies {
  readonly keyStore: KeyValueStore;
  readonly dataStore: KeyValueStore;
  readonly cipher: SessionCipher;
}

export function createEncryptedSessionStorage({
  keyStore,
  dataStore,
  cipher,
}: EncryptedSessionStorageDependencies): KeyValueStore {
  return {
    async getItem(name) {
      const [key, encrypted] = await Promise.all([keyStore.getItem(name), dataStore.getItem(name)]);
      if (key === null || encrypted === null) return null;
      try {
        return await cipher.decrypt(encrypted, key);
      } catch {
        // Conteúdo antigo, alterado ou sem a chave certa: trata como "sem sessão" e pede login.
        return null;
      }
    },

    async setItem(name, value) {
      const key = await cipher.createKey();
      await keyStore.setItem(name, key);
      await dataStore.setItem(name, await cipher.encrypt(value, key));
    },

    async removeItem(name) {
      await Promise.all([keyStore.removeItem(name), dataStore.removeItem(name)]);
    },
  };
}
