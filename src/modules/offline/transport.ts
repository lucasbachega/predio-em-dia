import type { Result } from '@/modules/core/result';

import type { OutboxOp } from './types';

export type TransportFailure =
  | { readonly kind: 'unauthorized' }
  | { readonly kind: 'temporary'; readonly detail: string }
  | { readonly kind: 'definitive'; readonly detail: string };

export type OpOutcome =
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
    ops: readonly OutboxOp[],
  ) => Promise<Result<readonly OpOutcome[], TransportFailure>>;
  readonly pull: (
    entity: string,
    cursor: string | null,
    limit: number,
  ) => Promise<Result<PullPage, TransportFailure>>;
  readonly fetch: (entity: string, id: string) => Promise<Result<unknown, TransportFailure>>;
}
