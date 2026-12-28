import { fireEvent, screen } from '@testing-library/react-native';

import { AGIL } from '@tests/support/orders';
import { renderWithUi } from '@tests/render-ui';

import { ProfessionalCard } from './ProfessionalCard';

describe('ProfessionalCard', () => {
  it('mostra iniciais, nota, região e preço de referência', async () => {
    await renderWithUi(<ProfessionalCard professional={AGIL} onPress={jest.fn()} />);

    expect(screen.getByText('PÁ')).toBeOnTheScreen();
    expect(screen.getByText('4,5 (40 avaliações)')).toBeOnTheScreen();
    expect(screen.getByText('Centro')).toBeOnTheScreen();
    expect(screen.getByText(/^A partir de R\$\s150,00$/)).toBeOnTheScreen();
  });

  it('o toque escolhe o profissional', async () => {
    const onPress = jest.fn();
    await renderWithUi(<ProfessionalCard professional={AGIL} onPress={onPress} />);

    await fireEvent.press(screen.getByTestId(`professional-${AGIL.id}`));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
