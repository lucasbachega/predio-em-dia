import { screen } from '@testing-library/react-native';

import { renderWithUi } from '../../../../tests/render-ui';
import { lightTheme } from '../../theme/theme';

import { Text } from '.';

describe('Text', () => {
  it('títulos são anunciados como cabeçalho', async () => {
    await renderWithUi(<Text variant="headline">Chamados</Text>);
    expect(screen.getByRole('header', { name: 'Chamados' })).toBeOnTheScreen();
  });

  it('texto comum não é cabeçalho', async () => {
    await renderWithUi(<Text>Garagem</Text>);
    expect(screen.queryByRole('header')).toBeNull();
  });

  it('aplica a cor do tom a partir dos tokens', async () => {
    await renderWithUi(<Text tone="danger">Erro</Text>);
    expect(screen.getByText('Erro')).toHaveStyle({ color: lightTheme.colors.danger });
  });
});
