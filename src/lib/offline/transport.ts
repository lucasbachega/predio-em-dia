import type { Result } from '@/utils/result';

import type { OutboxOperation } from './types';

export type TransportFailure =
  | { readonly kind: 'unauthorized' }
  | { readonly kind: 'temporary'; readonly detail: string }
  | { readonly kind: 'definitive'; readonly detail: string };

export type OperationOutcome =
  | { readonly opId: string; readonly status: 'applied' | 'duplicate'; readonly record: unknown }
  | { readonly opId: string; readonly status: 'conflict'; readonly current: unknown }
  | {
      readonly opId: string;
      readonly status: 'rejected';
      readonly code: string;
      readonly retryable: boolean;
    };

export interface PullPage {
  readonly records: readonly unknown[];
  // Cursor depois do último registro; nulo quando a página veio vazia.
  readonly next: string | null;
}

export interface SyncTransport {
  readonly push: (
    operations: readonly OutboxOperation[],
  ) => Promise<Result<readonly OperationOutcome[], TransportFailure>>;
  readonly pull: (
    entity: string,
    cursor: string | null,
    limit: number,
  ) => Promise<Result<PullPage, TransportFailure>>;
  readonly fetch: (entity: string, id: string) => Promise<Result<unknown, TransportFailure>>;
}
