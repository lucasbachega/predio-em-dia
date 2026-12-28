import type { Result } from '@/utils/result';
import type { DiscardError, FlushError, SyncEngine, SyncStatus } from '@/modules/offline';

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

// O que a feature de chamados (e o pedido, que parte de um chamado) usa da fila offline.
// A fila em si é genérica e fica em modules/offline.
export interface TicketSyncControls {
  readonly getStatus: () => SyncStatus;
  readonly subscribe: (listener: () => void) => () => void;
  readonly refresh: () => Promise<void>;
  readonly retry: (id: TicketId) => Promise<void>;
  readonly discard: (id: TicketId) => Promise<Result<void, DiscardError>>;
  // Envia agora o que está na fila para este chamado e diz se ele chegou ao servidor.
  readonly flush: (id: string) => Promise<Result<void, FlushError>>;
}

export function createTicketSyncControls(sync: SyncEngine): TicketSyncControls {
  return {
    getStatus: sync.getStatus,
    subscribe: sync.subscribe,
    refresh: () => sync.syncNow({ pull: true }),
    retry: (id) => sync.retry(TICKET_ENTITY, id),
    discard: (id) => sync.discard(TICKET_ENTITY, id),
    flush: (id) => sync.flushEntity(TICKET_ENTITY, id),
  };
}
