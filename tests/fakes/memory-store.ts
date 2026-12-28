import type { KeyValueStore } from '@/modules/core/key-value-store';

export interface MemoryStore extends KeyValueStore {
  readonly entries: Map<string, string>;
}

export function createMemoryStore(): MemoryStore {
  const entries = new Map<string, string>();
  return {
    entries,
    getItem: (key) => Promise.resolve(entries.get(key) ?? null),
    setItem: (key, value) => {
      entries.set(key, value);
      return Promise.resolve();
    },
    removeItem: (key) => {
      entries.delete(key);
      return Promise.resolve();
    },
  };
}
