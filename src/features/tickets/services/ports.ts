import type { SqlRunner } from '@/modules/database';

import type { Ticket, TicketId } from '../model/ticket';

export interface StoredTicket {
  readonly ticket: Ticket;
  // Versão do servidor que a linha local reflete; nula enquanto o chamado nunca sincronizou.
  readonly serverVersion: number | null;
}

export interface TicketRepository {
  readonly listActive: (db: SqlRunner) => Promise<readonly Ticket[]>;
  readonly find: (db: SqlRunner, id: TicketId) => Promise<StoredTicket | null>;
  readonly insert: (transaction: SqlRunner, ticket: Ticket) => Promise<void>;
  readonly save: (transaction: SqlRunner, ticket: Ticket) => Promise<void>;
  readonly saveServerState: (
    transaction: SqlRunner,
    ticket: Ticket,
    serverVersion: number,
  ) => Promise<void>;
  readonly remove: (transaction: SqlRunner, id: TicketId) => Promise<void>;
}
