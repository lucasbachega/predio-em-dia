import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderWithTickets } from '@tests/render-tickets';
import { createTicketsHarness, TICKET_FORM } from '@tests/support/tickets';
import type { TicketId } from '@/features/tickets/model/ticket';

import { EditTicketScreen } from '@/features/tickets/screens/EditTicketScreen';

describe('EditTicketScreen', () => {
  it('abre preenchido e salva só o que mudou', async () => {
    const harness = await createTicketsHarness();
    const ticket = await harness.service.create(TICKET_FORM);
    await harness.db.run('DELETE FROM outbox');
    await harness.db.run('UPDATE tickets SET server_version = 1');
    const onDone = jest.fn();
    await renderWithTickets(<EditTicketScreen id={ticket.id} onDone={onDone} />, { harness });

    const title = await screen.findByLabelText('Título');
    expect(title.props.value).toBe(TICKET_FORM.title);
    expect(
      screen.getByRole('button', { name: 'Categoria: Portões e serralheria' }),
    ).toBeOnTheScreen();

    await fireEvent.changeText(title, 'Portão travando de novo');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledTimes(1);
    });
    expect((await harness.outbox.list(harness.db)).map((operation) => operation.payload)).toEqual([
      { title: 'Portão travando de novo' },
    ]);
  });

  it('chamado inexistente mostra "não encontrado"', async () => {
    await renderWithTickets(
      <EditTicketScreen
        id={'ffffffff-ffff-4fff-8fff-ffffffffffff' as TicketId}
        onDone={jest.fn()}
      />,
    );
    expect(await screen.findByText('Chamado não encontrado')).toBeOnTheScreen();
  });
});
