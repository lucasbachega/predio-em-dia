export type { ConflictDecision, SyncEntityAdapter } from './adapter';
export { createOutboxStore } from './outbox-store';
export type { OutboxStore } from './outbox-store';
export { MAX_ATTEMPTS } from './retry-policy';
export type { SyncNotice, SyncPhase, SyncStatus } from './status';
export { createSyncEngine } from './sync-engine';
export type {
  DiscardError,
  FlushError,
  SyncEngine,
  SyncEngineDependencies,
  Timers,
} from './sync-engine';
export { syncLocalModule } from './sync-local-module';
export type { OperationOutcome, PullPage, SyncTransport, TransportFailure } from './transport';
export type {
  EntitySyncState,
  MergeRules,
  NewOperation,
  OperationKind,
  OutboxOperation,
} from './types';
