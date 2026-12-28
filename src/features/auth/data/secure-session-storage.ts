import aesjs from 'aes-js';

import type { KeyValueStore } from '@/modules/core/key-value-store';

export interface SecureSessionStorageDeps {
  // Keychain/Keystore: guarda só a chave (32 bytes), bem abaixo do limite de ~2 KB.
  readonly keyStore: KeyValueStore;
  // Armazenamento comum: guarda a sessão já cifrada, sem limite de tamanho.
  readonly blobStore: KeyValueStore;
  readonly randomBytes: (length: number) => Uint8Array;
}

const KEY_BYTES = 32;

function encrypt(key: Uint8Array, plain: string): string {
  const cipher = new aesjs.ModeOfOperation.ctr(key, new aesjs.Counter(1));
  return aesjs.utils.hex.fromBytes(cipher.encrypt(aesjs.utils.utf8.toBytes(plain)));
}

function decrypt(key: Uint8Array, cipherHex: string): string {
  const cipher = new aesjs.ModeOfOperation.ctr(key, new aesjs.Counter(1));
  return aesjs.utils.utf8.fromBytes(cipher.decrypt(aesjs.utils.hex.toBytes(cipherHex)));
}

// Uma chave nova a cada gravação: o contador fixo do CTR nunca se repete com a mesma chave.
export function createSecureSessionStorage({
  keyStore,
  blobStore,
  randomBytes,
}: SecureSessionStorageDeps): KeyValueStore {
  return {
    async getItem(name) {
      const [keyHex, cipherHex] = await Promise.all([
        keyStore.getItem(name),
        blobStore.getItem(name),
      ]);
      if (keyHex === null || cipherHex === null) return null;
      try {
        const plain = decrypt(aesjs.utils.hex.toBytes(keyHex), cipherHex);
        JSON.parse(plain);
        return plain;
      } catch {
        return null;
      }
    },
    async setItem(name, value) {
      const key = randomBytes(KEY_BYTES);
      await keyStore.setItem(name, aesjs.utils.hex.fromBytes(key));
      await blobStore.setItem(name, encrypt(key, value));
    },
    async removeItem(name) {
      await Promise.all([keyStore.removeItem(name), blobStore.removeItem(name)]);
    },
  };
}
