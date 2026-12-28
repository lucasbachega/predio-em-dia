import type { Ticket } from '../model/ticket';

// Chaves do cache de chamados. Ficam à parte para o provider e as consultas não se importarem.
export const ticketKeys = {
  all: ['tickets'] as const,
  list: () => [...ticketKeys.all, 'list'] as const,
  detail: (id: Ticket['id']) => [...ticketKeys.all, 'detail', id] as const,
  // Escritas de um chamado: a tela usa para saber se há uma em andamento.
  writes: (id?: Ticket['id']) =>
    id === undefined
      ? ([...ticketKeys.all, 'write'] as const)
      : ([...ticketKeys.all, 'write', id] as const),
};
