import { fireEvent, screen, within } from '@testing-library/react-native';

import { PINHEIRO, setupOrderTicket } from '@tests/support/orders';
import { renderWithTickets } from '@tests/render-tickets';
import { userServicesFor } from '@tests/support/sync';

import { OrderSummaryScreen } from '@/features/orders/screens/OrderSummaryScreen';

describe('OrderSummaryScreen', () => {
  async function withOrder() {
    const { harness, ticket } = await setupOrderTicket();
    await harness.engine.syncNow();
    const user = userServicesFor(harness);
    const created = await user.fakeOrders.gateway.requestService({
      ticketId: ticket.id,
      professionalId: PINHEIRO.id,
      preferredDate: '2026-12-26',
      preferredPeriod: 'morning',
      notes: 'Portaria às 8h',
    });
    if (!created.ok) throw new Error('pedido de teste falhou');
    const onCancelled = jest.fn();
    await renderWithTickets(<OrderSummaryScreen ticket={ticket} onCancelled={onCancelled} />, {
      harness,
      user,
    });
    await screen.findByTestId('order-protocol');
    return { harness, ticket, protocol: created.value.protocol, onCancelled };
  }

  it('sem pedido ativo, explica', async () => {
    const { harness, ticket } = await setupOrderTicket();
    await renderWithTickets(<OrderSummaryScreen ticket={ticket} onCancelled={jest.fn()} />, {
      harness,
    });
    expect(await screen.findByText('Nenhum pedido ativo para este chamado')).toBeOnTheScreen();
  });

  it('mostra o protocolo e os dados do pedido', async () => {
    const { protocol } = await withOrder();
    expect(screen.getByTestId('order-protocol')).toHaveTextContent(protocol);
    expect(screen.getByText(/sábado, 26 de dezembro de 2026 · Manhã/)).toBeOnTheScreen();
    expect(screen.getByText(/^A partir de R\$\s180,00$/)).toBeOnTheScreen();
    expect(screen.getByText('Portaria às 8h')).toBeOnTheScreen();
  });

  it('cancelar depois de confirmar devolve o chamado para aberto', async () => {
    const { harness, ticket, onCancelled } = await withOrder();

    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar pedido' }));
    const dialog = await screen.findByTestId('confirm-cancel-order');
    await fireEvent.press(within(dialog).getByRole('button', { name: 'Cancelar pedido' }));

    expect(await screen.findByText('Pedido cancelado')).toBeOnTheScreen();
    expect(onCancelled).toHaveBeenCalledTimes(1);
    expect((await harness.service.get(ticket.id))?.ticket.status).toBe('open');
  });
});
