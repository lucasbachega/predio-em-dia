import { screen } from '@testing-library/react-native';

import { Text } from '@/components';
import { renderWithTickets } from '@tests/render-tickets';
import { createTicketsHarness, TICKET_FORM } from '@tests/support/tickets';

import type { TicketId } from '../model/ticket';

import { TicketLoader } from './TicketLoader';

describe('TicketLoader', () => {
  it('entrega o chamado carregado para o conteúdo', async () => {
    const harness = await createTicketsHarness();
    const ticket = await harness.service.create(TICKET_FORM);

    await renderWithTickets(
      <TicketLoader id={ticket.id}>{(loaded) => <Text>{loaded.title}</Text>}</TicketLoader>,
      { harness },
    );

    expect(await screen.findByText(TICKET_FORM.title)).toBeOnTheScreen();
  });

  it('chamado inexistente mostra "não encontrado"', async () => {
    await renderWithTickets(
      <TicketLoader id={'00000000-0000-4000-8000-000000000000' as TicketId}>
        {() => <Text>não deveria aparecer</Text>}
      </TicketLoader>,
    );

    expect(await screen.findByText('Chamado não encontrado')).toBeOnTheScreen();
    expect(screen.queryByText('não deveria aparecer')).toBeNull();
  });
});
