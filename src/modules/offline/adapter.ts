import type { JsonObject } from '@/utils/json';
import type { SqlRunner } from '@/modules/database';

import type { OutboxOperation } from './types';

export type ConflictDecision =
  // A entidade não existe mais no servidor: todas as operações dela saem da fila.
  | { readonly type: 'discard_entity'; readonly notice: string | null }
  | { readonly type: 'drop'; readonly notice: string | null }
  | { readonly type: 'resend'; readonly payload: JsonObject; readonly notice: string | null };

// O que o engine precisa saber de cada entidade sincronizável. Entidade nova = adapter novo.
export interface SyncEntityAdapter {
  readonly entity: string;
  readonly identify: (record: unknown) => { readonly id: string; readonly version: number };
  // Grava o estado do servidor e reaplica por cima as operações que ainda estão na fila.
  readonly applyServerState: (
    transaction: SqlRunner,
    record: unknown,
    pending: readonly OutboxOperation[],
  ) => Promise<void>;
  readonly removeLocal: (transaction: SqlRunner, id: string) => Promise<void>;
  readonly resolveConflict: (operation: OutboxOperation, current: unknown) => ConflictDecision;
}
