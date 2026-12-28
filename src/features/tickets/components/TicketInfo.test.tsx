import { screen } from '@testing-library/react-native';

import { aTicket } from '@tests/factories/ticket';
import { renderWithUi } from '@tests/render-ui';

import { TicketInfo } from './TicketInfo';

describe('TicketInfo', () => {
  it('aberto mostra só os detalhes', async () => {
    await renderWithUi(
      <TicketInfo ticket={aTicket({ location: 'Hall', category: 'electrical' })} />,
    );

    expect(screen.getByText('Detalhes')).toBeOnTheScreen();
    expect(screen.getByText('Hall')).toBeOnTheScreen();
    expect(screen.getByText('Elétrica')).toBeOnTheScreen();
    expect(screen.queryByText('Resolução')).toBeNull();
  });

  it('resolvido mostra a resolução com custo', async () => {
    await renderWithUi(
      <TicketInfo
        ticket={aTicket({
          status: 'resolved',
          resolvedAt: '2026-12-28T12:00:00.000Z',
          resolutionCostCents: 15_000,
          resolutionNote: 'Troca do sensor',
        })}
      />,
    );

    expect(screen.getByText('Resolução')).toBeOnTheScreen();
    expect(screen.getByText(/^R\$\s150,00$/)).toBeOnTheScreen();
    expect(screen.getByText('Troca do sensor')).toBeOnTheScreen();
  });
});
