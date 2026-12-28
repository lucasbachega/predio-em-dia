import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import Storage from 'expo-sqlite/kv-store';

import type { KeyValueStore } from '@/lib/supabase';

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

// --- No aparelho -------------------------------------------------------------------------------

// Keychain (iOS) e Keystore (Android): fica só neste aparelho, fora de backups.
const keyStore: KeyValueStore = {
  getItem: (name) =>
    SecureStore.getItemAsync(name, {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    }),
  setItem: (name, value) =>
    SecureStore.setItemAsync(name, value, {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    }),
  removeItem: (name) => SecureStore.deleteItemAsync(name),
};

const dataStore: KeyValueStore = {
  getItem: (name) => Storage.getItemAsync(name),
  setItem: (name, value) => Storage.setItemAsync(name, value),
  removeItem: async (name) => {
    await Storage.removeItemAsync(name);
  },
};

// O expo-crypto recebe e devolve texto em base64. encodeURIComponent deixa o texto só com ASCII,
// para acentos (ex.: nome do usuário na sessão) sobreviverem ao btoa/atob.
const textToBase64 = (text: string) => btoa(encodeURIComponent(text));
const base64ToText = (base64: string) => decodeURIComponent(atob(base64));

// O expo-crypto tipa import() como a classe base, mas o objeto devolvido é um AESEncryptionKey.
async function importKey(hex: string): Promise<AESEncryptionKey> {
  return AESEncryptionKey.import(hex, 'hex');
}

// AES-GCM nativo: além de cifrar, detecta se o conteúdo foi alterado.
const aesCipher: SessionCipher = {
  createKey: async () => (await AESEncryptionKey.generate()).encoded('hex'),

  encrypt: async (text, key) => {
    const sealed = await aesEncryptAsync(textToBase64(text), await importKey(key));
    return sealed.combined('base64');
  },

  decrypt: async (encrypted, key) => {
    const plainBase64 = await aesDecryptAsync(
      AESSealedData.fromCombined(encrypted),
      await importKey(key),
      { output: 'base64' },
    );
    return base64ToText(plainBase64);
  },
};

export function createDeviceSessionStorage(): KeyValueStore {
  return createEncryptedSessionStorage({ keyStore, dataStore, cipher: aesCipher });
}
