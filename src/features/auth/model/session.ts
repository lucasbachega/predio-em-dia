import type { Brand } from '@/utils/brand';

export type UserId = Brand<string, 'UserId'>;

export interface AuthSession {
  readonly userId: UserId;
  readonly email: string;
}
