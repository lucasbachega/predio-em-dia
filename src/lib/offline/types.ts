import type { JsonObject } from '@/utils/json';

export type OperationKind = 'create' | 'update' | 'delete';
export type OperationStatus = 'pending' | 'in_flight' | 'failed';

// Derivado da fila, nunca guardado na entidade: não tem como divergir.
export type EntitySyncState = 'synced' | 'pending' | 'syncing' | 'failed';

export interface OutboxOperation {
  readonly seq: number;
  readonly opId: string;
  readonly entity: string;
  readonly entityId: string;
  readonly kind: OperationKind;
  readonly payload: JsonObject;
  readonly baseVersion: number | null;
  readonly status: OperationStatus;
  readonly attempts: number;
  readonly nextAttemptAt: number;
  readonly lastError: string | null;
  readonly createdAt: number;
}

export interface NewOperation {
  readonly entity: string;
  readonly entityId: string;
  readonly kind: OperationKind;
  readonly payload: JsonObject;
  readonly baseVersion: number | null;
  readonly notBefore?: number;
}

export interface MergeRules {
  // Campos que um `create` aceita: um update só é absorvido se mexer apenas neles.
  readonly createKeys: ReadonlySet<string>;
}
