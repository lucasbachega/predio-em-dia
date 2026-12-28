import { aTicket } from '@tests/factories/ticket';

import {
  createOperation,
  deleteOperation,
  UNDO_WINDOW_MS,
  updateOperation,
} from './queue-operations';

describe('operações da fila', () => {
  it('create leva só os campos que o servidor precisa para criar', () => {
    const ticket = aTicket({ title: 'Portão', location: 'Garagem', status: 'resolved' });
    expect(createOperation(ticket)).toEqual({
      kind: 'create',
      payload: {
        title: 'Portão',
        description: ticket.description,
        location: 'Garagem',
        category: ticket.category,
        urgency: ticket.urgency,
      },
    });
  });

  it('update leva só os campos alterados', () => {
    expect(updateOperation({ title: 'Novo título' })).toEqual({
      kind: 'update',
      payload: { title: 'Novo título' },
    });
  });

  it('delete espera a janela do "Desfazer" antes de sair do celular', () => {
    const now = new Date('2026-12-28T12:00:00.000Z');
    expect(deleteOperation(now)).toEqual({
      kind: 'delete',
      payload: {},
      notBefore: now.getTime() + UNDO_WINDOW_MS,
    });
  });
});
