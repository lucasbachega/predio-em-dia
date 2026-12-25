export {
  createTicketService,
  createTicketSyncControls,
  TICKET_CREATE_KEYS,
  TICKET_ENTITY,
  type TicketService,
  type TicketSyncControls,
  type TicketView,
} from './application';
export type { TicketId } from './domain';
export { ticketsLocalModule } from './infrastructure/local-module';
export { createSqliteTicketRepository } from './infrastructure/sqlite-ticket-repository';
export { createTicketSyncAdapter } from './infrastructure/ticket-sync-adapter';
export * from './presentation';
