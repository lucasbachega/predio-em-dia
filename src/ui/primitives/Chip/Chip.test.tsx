import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithUi } from '../../../../tests/render-ui';

import { Chip } from '.';

describe('Chip', () => {
  it('quando clicável, é um botão com estado de seleção', async () => {
    const onPress = jest.fn();
    await renderWithUi(<Chip label="Elétrica" selected onPress={onPress} icon="electrical" />);

    const chip = screen.getByRole('button', { name: 'Elétrica' });
    await fireEvent.press(chip);

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(chip).toBeSelected();
  });

  it('sem onPress é só informativo', async () => {
    await renderWithUi(<Chip label="Alta" />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Alta')).toBeOnTheScreen();
  });
});
