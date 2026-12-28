export type SyncPhase = 'idle' | 'syncing' | 'offline' | 'paused' | 'error';

export interface SyncStatus {
  readonly phase: SyncPhase;
  readonly pending: number;
  readonly failed: number;
}

export interface SyncNotice {
  readonly entity: string;
  readonly entityId: string;
  readonly code: string;
}
