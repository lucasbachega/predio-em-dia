import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { PINHEIRO, setupOrderTicket } from '@tests/support/orders';
import { renderWithTickets } from '@tests/render-tickets';
import { RequestServiceScreen } from '@/features/orders/screens/RequestServiceScreen';

describe('RequestServiceScreen', () => {
  const TODAY = new Date(2026, 11, 24, 22, 0);

  async function renderRequest(options: { online?: boolean } = {}) {
    const { harness, ticket } = await setupOrderTicket(options);
    const onDone = jest.fn();
    const view = await renderWithTickets(
      <RequestServiceScreen
        ticketId={ticket.id}
        professionalId={PINHEIRO.id}
        today={TODAY}
        onDone={onDone}
      />,
      { harness },
    );
    return { ...view, ticket, onDone };
  }

  it('pede a data e confirma o pedido de um chamado criado offline, já sincronizando', async () => {
    const { harness, ticket, onDone, fakeOrders } = await renderRequest();
    expect(await screen.findByText('Serralheria Pinheiro')).toBeOnTheScreen();
    expect(screen.queryByTestId('order-date-2026-12-24')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar pedido' }));
    expect(await screen.findByText('Escolha uma data')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('order-date-2026-12-26'));
    await fireEvent.press(screen.getByLabelText('Tarde'));
    await fireEvent.changeText(screen.getByLabelText('Observação (opcional)'), 'Portaria às 8h');
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar pedido' }));

    await waitFor(() => {
      expect(onDone).toHaveBeenCalledTimes(1);
    });
    expect([...fakeOrders.orders.values()]).toEqual([
      expect.objectContaining({
        ticketId: ticket.id,
        preferredDate: '2026-12-26',
        preferredPeriod: 'afternoon',
        notes: 'Portaria às 8h',
      }),
    ]);
    expect((await harness.service.get(ticket.id))?.ticket.status).toBe('in_progress');
  });

  it('erro do servidor aparece e o pedido não segue', async () => {
    const { harness, ticket, onDone } = await renderRequest();
    await harness.engine.syncNow();
    harness.server.editElsewhere(ticket.id, { status: 'resolved' });
    await screen.findByText('Serralheria Pinheiro');

    await fireEvent.press(screen.getByTestId('order-date-2026-12-26'));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar pedido' }));

    expect(
      await screen.findByText('Este chamado não está mais aberto. Ele pode já ter um pedido.'),
    ).toBeOnTheScreen();
    expect(onDone).not.toHaveBeenCalled();
  });
});
