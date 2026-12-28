import { fireEvent, screen } from '@testing-library/react-native';

import { AGIL, setupOrderTicket } from '@tests/support/orders';
import { renderWithTickets } from '@tests/render-tickets';

import { ProfessionalsScreen } from '@/features/orders/screens/ProfessionalsScreen';

describe('ProfessionalsScreen', () => {
  it('lista os profissionais da categoria, melhor avaliado primeiro, e abre o escolhido', async () => {
    const { harness, ticket } = await setupOrderTicket();
    const onSelect = jest.fn();
    await renderWithTickets(
      <ProfessionalsScreen
        ticket={ticket}
        categoryLabel="Portões e serralheria"
        onSelect={onSelect}
      />,
      { harness },
    );

    const cards = await screen.findAllByLabelText(/a partir de/);
    expect(cards.map((card) => card.props.accessibilityLabel as string)).toEqual([
      expect.stringMatching(
        /^Serralheria Pinheiro, nota 4,8 \(64 avaliações\), Zona Oeste, a partir de R\$\s180,00$/,
      ),
      expect.stringMatching(/^Portões Ágil, nota 4,5/),
    ]);

    await fireEvent.press(screen.getByTestId(`professional-${AGIL.id}`));
    expect(onSelect).toHaveBeenCalledWith(AGIL.id);
  });

  it('busca sem acento e avisa quando nada combina', async () => {
    const { harness, ticket } = await setupOrderTicket();
    await renderWithTickets(
      <ProfessionalsScreen ticket={ticket} categoryLabel="Portões" onSelect={jest.fn()} />,
      { harness },
    );
    await screen.findByText('Serralheria Pinheiro');

    await fireEvent.changeText(screen.getByLabelText('Buscar profissional pelo nome'), 'agil');
    expect(screen.queryByText('Serralheria Pinheiro')).toBeNull();
    expect(screen.getByText('Portões Ágil')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Buscar profissional pelo nome'), 'xyz');
    expect(screen.getByText('Nenhum profissional encontrado para "xyz"')).toBeOnTheScreen();
  });

  it('offline explica que o catálogo precisa de internet e carrega ao tentar de novo online', async () => {
    const { harness, ticket } = await setupOrderTicket({ online: false });
    await renderWithTickets(
      <ProfessionalsScreen ticket={ticket} categoryLabel="Portões" onSelect={jest.fn()} />,
      { harness },
    );

    expect(await screen.findByText('Sem internet. Conecte-se para continuar.')).toBeOnTheScreen();

    harness.connectivity.set(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText('Serralheria Pinheiro')).toBeOnTheScreen();
  });
});
