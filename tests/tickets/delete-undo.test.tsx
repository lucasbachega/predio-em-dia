import { fireEvent, screen, within } from '@testing-library/react-native';
import { useState } from 'react';

import { TicketDetailScreen, TicketListScreen, type TicketId } from '@/features/tickets';
import { renderWithTickets } from '@tests/render-tickets';
import { createTicketsHarness, TICKET_FORM } from '@tests/support/tickets';

// Lista e detalhe trocando de tela como o app faz, para testar o caminho completo.
function ListAndDetail() {
  const [openId, setOpenId] = useState<TicketId | null>(null);
  if (openId === null) return <TicketListScreen onOpen={setOpenId} onCreate={jest.fn()} />;
  return (
    <TicketDetailScreen
      id={openId}
      onEdit={jest.fn()}
      onDeleted={() => {
        setOpenId(null);
      }}
    />
  );
}

describe('excluir, desfazer e abrir de novo', () => {
  it('o detalhe mostra o chamado restaurado, sem "não encontrado"', async () => {
    const harness = await createTicketsHarness();
    const ticket = await harness.service.create(TICKET_FORM);
    await renderWithTickets(<ListAndDetail />, { harness });

    await fireEvent.press(await screen.findByTestId(`ticket-${ticket.id}`));
    await fireEvent.press(await screen.findByRole('button', { name: 'Excluir chamado' }));
    const dialog = await screen.findByTestId('confirm-delete');
    await fireEvent.press(within(dialog).getByRole('button', { name: 'Excluir' }));

    await fireEvent.press(await screen.findByText('Desfazer'));
    await fireEvent.press(await screen.findByTestId(`ticket-${ticket.id}`));

    expect(await screen.findByLabelText('Status: Aberto')).toBeOnTheScreen();
    expect(screen.queryByText('Chamado não encontrado')).toBeNull();
  });
});
