import type { JsonObject } from '@/modules/core/json';
import type { SqlRunner } from '@/modules/database';

import type { OutboxOp } from './types';

export type ConflictDecision =
  // A entidade não existe mais no servidor: todas as ops dela saem da fila.
  | { readonly type: 'discard_entity'; readonly notice: string | null }
  | { readonly type: 'drop'; readonly notice: string | null }
  | { readonly type: 'resend'; readonly payload: JsonObject; readonly notice: string | null };

// O que o engine precisa saber de cada entidade sincronizável. Entidade nova = adapter novo.
export interface SyncEntityAdapter {
  readonly entity: string;
  readonly identify: (record: unknown) => { readonly id: string; readonly version: number };
  // Grava o estado do servidor e reaplica por cima as ops que ainda estão na fila.
  readonly applyServerState: (
    tx: SqlRunner,
    record: unknown,
    pending: readonly OutboxOp[],
  ) => Promise<void>;
  readonly removeLocal: (tx: SqlRunner, id: string) => Promise<void>;
  readonly resolveConflict: (op: OutboxOp, current: unknown) => ConflictDecision;
}
