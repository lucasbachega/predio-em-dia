import type { Result } from '@/modules/core/result';
import type { DiscardError, SyncEngine, SyncStatus } from '@/modules/offline';

import type { TicketId } from '../model';

import { TICKET_ENTITY } from './ticket-service';

// O que as telas de chamados precisam da sincronização; a fila em si fica fora da feature.
export interface TicketSyncControls {
  readonly getStatus: () => SyncStatus;
  readonly subscribe: (listener: () => void) => () => void;
  readonly refresh: () => Promise<void>;
  readonly retry: (id: TicketId) => Promise<void>;
  readonly discard: (id: TicketId) => Promise<Result<void, DiscardError>>;
}

export function createTicketSyncControls(sync: SyncEngine): TicketSyncControls {
  return {
    getStatus: sync.getStatus,
    subscribe: sync.subscribe,
    refresh: () => sync.syncNow({ pull: true }),
    retry: (id) => sync.retry(TICKET_ENTITY, id),
    discard: (id) => sync.discard(TICKET_ENTITY, id),
  };
}
