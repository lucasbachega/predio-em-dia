import { screen } from '@testing-library/react-native';

import { Text } from '../../primitives/Text';
import { renderWithUi } from '@tests/render-ui';

import { AnimatedItem } from './AnimatedItem';

describe('AnimatedItem', () => {
  it('mostra o conteúdo dentro da animação', async () => {
    await renderWithUi(
      <AnimatedItem>
        <Text>Portão travando</Text>
      </AnimatedItem>,
    );
    expect(screen.getByText('Portão travando')).toBeOnTheScreen();
  });
});
