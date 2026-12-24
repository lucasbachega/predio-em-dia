import { screen } from '@testing-library/react-native';

import { renderWithUi } from '../../../tests/render-ui';
import { Text } from '../primitives/Text';

import { OfflineBanner } from './OfflineBanner';
import { Screen } from './Screen';

describe('Screen', () => {
  it('compõe banner, conteúdo e rodapé', async () => {
    await renderWithUi(
      <Screen banner={<OfflineBanner visible />} footer={<Text>Rodapé</Text>} scrollable>
        <Text>Conteúdo</Text>
      </Screen>,
    );

    expect(screen.getByTestId('offline-banner')).toBeOnTheScreen();
    expect(screen.getByText('Conteúdo')).toBeOnTheScreen();
    expect(screen.getByText('Rodapé')).toBeOnTheScreen();
  });
});
