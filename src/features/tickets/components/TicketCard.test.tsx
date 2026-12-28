import { fireEvent, screen } from '@testing-library/react-native';

import { aTicket } from '@tests/factories/ticket';
import { renderWithUi } from '@tests/render-ui';

import { TicketCard } from './TicketCard';

describe('TicketCard', () => {
  const ticket = aTicket({
    title: 'Vazamento na caixa',
    location: 'Cobertura',
    category: 'plumbing',
    urgency: 'high',
  });

  it('mostra título, local, categoria e urgência', async () => {
    await renderWithUi(<TicketCard view={{ ticket, sync: 'synced' }} onOpen={jest.fn()} />);

    expect(screen.getByText('Vazamento na caixa')).toBeOnTheScreen();
    expect(screen.getByText('Cobertura · Hidráulica')).toBeOnTheScreen();
    expect(screen.getByText('Alta')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Vazamento na caixa, Cobertura, urgência alta' }),
    ).toBeOnTheScreen();
  });

  it('pendente leva o estado no rótulo e só um ícone na tela', async () => {
    await renderWithUi(<TicketCard view={{ ticket, sync: 'pending' }} onOpen={jest.fn()} />);

    expect(screen.getByLabelText(/pendente de envio$/)).toBeOnTheScreen();
    expect(screen.queryByText('Pendente')).toBeNull();
  });

  it('o toque abre o chamado pelo id', async () => {
    const onOpen = jest.fn();
    await renderWithUi(<TicketCard view={{ ticket, sync: 'synced' }} onOpen={onOpen} />);

    await fireEvent.press(screen.getByTestId(`ticket-${ticket.id}`));
    expect(onOpen).toHaveBeenCalledWith(ticket.id);
  });
});
