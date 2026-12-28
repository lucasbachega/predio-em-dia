import { TicketPatch, TicketRecord } from '@contracts/ticket.ts';

import type { SyncEntityAdapter } from '@/modules/offline';

import { TICKET_ENTITY } from '../services/ticket-sync';
import type { TicketRepository } from '../services/ports';
import { applyPatch, fromRecord, resolveTicketConflict } from '../model/sync';
import type { TicketId } from '../model/ticket';

interface TicketSyncAdapterDependencies {
  readonly repository: TicketRepository;
  readonly now: () => Date;
}

export function createTicketSyncAdapter({
  repository,
  now,
}: TicketSyncAdapterDependencies): SyncEntityAdapter {
  return {
    entity: TICKET_ENTITY,

    identify: (record) => {
      const { id, version } = TicketRecord.parse(record);
      return { id, version };
    },

    applyServerState: async (transaction, record, pending) => {
      const server = TicketRecord.parse(record);
      const timestamp = now().toISOString();
      let ticket = fromRecord(server);
      for (const operation of pending) {
        if (operation.kind === 'update')
          ticket = applyPatch(ticket, TicketPatch.parse(operation.payload), timestamp);
        if (operation.kind === 'delete') ticket = { ...ticket, deletedAt: timestamp };
      }
      await repository.saveServerState(transaction, ticket, server.version);
    },

    removeLocal: (transaction, id) => repository.remove(transaction, id as TicketId),

    resolveConflict: (operation, current) => {
      const server = current === null ? null : TicketRecord.parse(current);
      const resolution = resolveTicketConflict(
        {
          kind: operation.kind,
          patch: operation.kind === 'update' ? TicketPatch.parse(operation.payload) : null,
        },
        server,
      );
      if (server === null || server.deletedAt !== null) {
        return { type: 'discard_entity', notice: resolution.notice };
      }
      return resolution.type === 'drop'
        ? { type: 'drop', notice: resolution.notice }
        : { type: 'resend', payload: resolution.patch ?? {}, notice: resolution.notice };
    },
  };
}
