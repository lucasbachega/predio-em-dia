import { screen } from '@testing-library/react-native';

import { Text } from '../../primitives/Text';
import { renderWithUi } from '@tests/render-ui';

import { InfoRow, Section } from './Section';

describe('Section', () => {
  it('mostra o título e as linhas de dado', async () => {
    await renderWithUi(
      <Section title="Detalhes" testID="details">
        <InfoRow label="Local" value="Garagem" />
        <Text>Outro conteúdo</Text>
      </Section>,
    );

    expect(screen.getByTestId('details')).toBeOnTheScreen();
    expect(screen.getByText('Detalhes')).toBeOnTheScreen();
    expect(screen.getByText('Local')).toBeOnTheScreen();
    expect(screen.getByText('Garagem')).toBeOnTheScreen();
    expect(screen.getByText('Outro conteúdo')).toBeOnTheScreen();
  });
});
