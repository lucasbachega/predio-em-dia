import type { Brand } from '@/modules/core/brand';

export type UserId = Brand<string, 'UserId'>;

export interface AuthSession {
  readonly userId: UserId;
  readonly email: string;
  // true quando o token expirou e não deu para renovar (sem rede): o app segue usável offline.
  readonly stale: boolean;
}
