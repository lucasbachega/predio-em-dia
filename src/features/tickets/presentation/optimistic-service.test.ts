import { QueryClient } from '@tanstack/react-query';

import { createTicketsHarness, TICKET_FORM } from '../../../../tests/support/tickets';
import type { TicketDetailView, TicketView } from '../application';

import { ticketKeys, withOptimisticCache } from './optimistic-service';

async function setup() {
  const harness = await createTicketsHarness();
  // gcTime infinito: sem o timer de coleta, o Jest termina sem esperar 5 minutos.
  const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  const service = withOptimisticCache(harness.service, queryClient);
  queryClient.setQueryData<readonly TicketView[]>(ticketKeys.list(), []);
  const list = () => queryClient.getQueryData<readonly TicketView[]>(ticketKeys.list()) ?? [];
  return { harness, queryClient, service, list };
}

describe('withOptimisticCache', () => {
  it('o chamado criado entra na lista em cache como pendente, antes de qualquer releitura', async () => {
    const { service, list } = await setup();

    const ticket = await service.create(TICKET_FORM);

    expect(list()).toEqual([{ ticket, sync: 'pending' }]);
  });

  it('resolver atualiza a lista e o detalhe em cache', async () => {
    const { service, list, queryClient } = await setup();
    const ticket = await service.create(TICKET_FORM);
    queryClient.setQueryData<TicketDetailView>(ticketKeys.detail(ticket.id), {
      ticket,
      sync: 'synced',
      syncError: null,
    });

    await service.resolve(ticket.id, { costCents: 1500, note: null });

    expect(list()[0]?.ticket.status).toBe('resolved');
    expect(
      queryClient.getQueryData<TicketDetailView>(ticketKeys.detail(ticket.id))?.ticket.status,
    ).toBe('resolved');
  });

  it('excluir tira da lista e desfazer devolve', async () => {
    const { service, list } = await setup();
    const ticket = await service.create(TICKET_FORM);
    await service.resolve(ticket.id, { costCents: null, note: null });

    await service.remove(ticket.id);
    expect(list()).toEqual([]);

    await service.restore(ticket.id);
    expect(list().map((view) => view.ticket.id)).toEqual([ticket.id]);
  });

  it('erro do domínio não mexe no cache', async () => {
    const { service, list } = await setup();
    const ticket = await service.create(TICKET_FORM);
    const before = list();

    const result = await service.reopen(ticket.id);

    expect(result.ok).toBe(false);
    expect(list()).toBe(before);
  });
});
