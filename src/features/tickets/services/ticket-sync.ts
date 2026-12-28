import type { Result } from '@/utils/result';
import type { DiscardError, SyncEngine, SyncStatus } from '@/modules/offline';

import type { TicketCreateData } from '@contracts/ticket.ts';

import type { TicketId } from '../model/ticket';

// Como os chamados entram na fila offline.
export const TICKET_ENTITY = 'ticket';

// Campos que um "create" leva; edições antes do primeiro envio são fundidas nele.
export const TICKET_CREATE_KEYS: ReadonlySet<string> = new Set<keyof TicketCreateData>([
  'title',
  'description',
  'location',
  'category',
  'urgency',
]);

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
