import { TicketPatch, TicketRecord } from '@contracts/ticket.ts';

import type { SyncEntityAdapter } from '@/modules/offline';

import { TICKET_ENTITY } from '../services/ticket-service';
import type { TicketRepository } from '../services/ticket-repository';
import { applyPatch, fromRecord, resolveTicketConflict, type TicketId } from '../model';

interface Deps {
  readonly repository: TicketRepository;
  readonly now: () => Date;
}

export function createTicketSyncAdapter({ repository, now }: Deps): SyncEntityAdapter {
  return {
    entity: TICKET_ENTITY,

    identify: (record) => {
      const { id, version } = TicketRecord.parse(record);
      return { id, version };
    },

    applyServerState: async (tx, record, pending) => {
      const server = TicketRecord.parse(record);
      const timestamp = now().toISOString();
      let ticket = fromRecord(server);
      for (const op of pending) {
        if (op.kind === 'update')
          ticket = applyPatch(ticket, TicketPatch.parse(op.payload), timestamp);
        if (op.kind === 'delete') ticket = { ...ticket, deletedAt: timestamp };
      }
      await repository.saveServerState(tx, ticket, server.version);
    },

    removeLocal: (tx, id) => repository.remove(tx, id as TicketId),

    resolveConflict: (op, current) => {
      const server = current === null ? null : TicketRecord.parse(current);
      const resolution = resolveTicketConflict(
        { kind: op.kind, patch: op.kind === 'update' ? TicketPatch.parse(op.payload) : null },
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
