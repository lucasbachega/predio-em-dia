import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

import type { SessionCipher } from '@/features/auth/data/encrypted-session-storage';

// AES-GCM do Node, com o mesmo comportamento do expo-crypto: decifrar com chave errada
// ou conteúdo alterado rejeita.
export function createNodeCipher(): SessionCipher {
  return {
    createKey: () => Promise.resolve(randomBytes(32).toString('hex')),
    encrypt: (text, key) => {
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', Buffer.from(key, 'hex'), iv);
      const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
      return Promise.resolve(
        Buffer.concat([iv, encrypted, cipher.getAuthTag()]).toString('base64'),
      );
    },
    decrypt: (encrypted, key) =>
      new Promise((resolve) => {
        const bytes = Buffer.from(encrypted, 'base64');
        const decipher = createDecipheriv(
          'aes-256-gcm',
          Buffer.from(key, 'hex'),
          bytes.subarray(0, 12),
        );
        decipher.setAuthTag(bytes.subarray(bytes.length - 16));
        resolve(
          Buffer.concat([
            decipher.update(bytes.subarray(12, bytes.length - 16)),
            decipher.final(),
          ]).toString('utf8'),
        );
      }),
  };
}
