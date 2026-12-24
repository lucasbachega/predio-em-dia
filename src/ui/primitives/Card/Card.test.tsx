import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithUi } from '../../../../tests/render-ui';
import { Text } from '../Text';

import { Card } from '.';

describe('Card', () => {
  it('com onPress vira um botão com o rótulo informado', async () => {
    const onPress = jest.fn();
    await renderWithUi(
      <Card onPress={onPress} accessibilityLabel="Abrir chamado Lâmpada queimada">
        <Text>Lâmpada queimada</Text>
      </Card>,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir chamado Lâmpada queimada' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('sem onPress só agrupa conteúdo', async () => {
    await renderWithUi(
      <Card>
        <Text>Resumo</Text>
      </Card>,
    );
    expect(screen.queryByRole('button')).toBeNull();
  });
});
