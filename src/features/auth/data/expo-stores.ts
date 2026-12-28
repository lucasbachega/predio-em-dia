import { getRandomBytes } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import Storage from 'expo-sqlite/kv-store';

import type { KeyValueStore } from '@/modules/core/key-value-store';

import { createSecureSessionStorage } from './secure-session-storage';

const SECURE_OPTIONS: SecureStore.SecureStoreOptions = {
  // Não migra para backups nem para outro aparelho.
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

const keyStore: KeyValueStore = {
  getItem: (name) => SecureStore.getItemAsync(name, SECURE_OPTIONS),
  setItem: (name, value) => SecureStore.setItemAsync(name, value, SECURE_OPTIONS),
  removeItem: (name) => SecureStore.deleteItemAsync(name, SECURE_OPTIONS),
};

const blobStore: KeyValueStore = {
  getItem: (name) => Storage.getItemAsync(name),
  setItem: (name, value) => Storage.setItemAsync(name, value),
  async removeItem(name) {
    await Storage.removeItemAsync(name);
  },
};

export function createDeviceSessionStorage(): KeyValueStore {
  return createSecureSessionStorage({ keyStore, blobStore, randomBytes: getRandomBytes });
}
