// API pública dos chamados: o que as rotas, a feature de pedidos e a montagem do app usam.
// Dentro da feature, cada arquivo importa o outro direto.

// Telas
export { EditTicketScreen } from './screens/EditTicketScreen';
export { NewTicketScreen } from './screens/NewTicketScreen';
export { TicketDetailScreen } from './screens/TicketDetailScreen';
export { TicketListScreen } from './screens/TicketListScreen';

// Para os pedidos, que partem de um chamado
export { useTicket } from './hooks/queries';
export { CATEGORY_LABEL } from './labels';
export { TICKET_NOT_FOUND } from './messages';
export type { Ticket, TicketId } from './model/ticket';

// Para a montagem da sessão do usuário (setup/)
export { createTicketTransport } from './data/api';
export { ticketKeys } from './hooks/queries';
export { syncNoticeMessage } from './messages';
export { ticketsLocalModule } from './data/repository';
export { createTicketService, type TicketService } from './data/service';
export { createTicketSyncAdapter, TICKET_CREATE_KEYS, TICKET_ENTITY } from './data/sync';
