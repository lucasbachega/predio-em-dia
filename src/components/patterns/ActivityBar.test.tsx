import { screen } from '@testing-library/react-native';

import { renderWithUi } from '@tests/render-ui';

import { ActivityBar } from './ActivityBar';

describe('ActivityBar', () => {
  it('ativa, anuncia o trabalho em andamento', async () => {
    await renderWithUi(<ActivityBar active accessibilityLabel="Sincronizando" testID="bar" />);
    const bar = screen.getByTestId('bar');
    expect(bar.props.accessibilityLabel).toBe('Sincronizando');
    expect(bar.props.accessibilityState).toEqual({ busy: true });
  });

  it('parada, continua ocupando a mesma altura e fica fora do leitor de tela', async () => {
    await renderWithUi(
      <ActivityBar active={false} accessibilityLabel="Sincronizando" testID="bar" />,
    );
    const bar = screen.getByTestId('bar', { includeHiddenElements: true });
    expect(bar.props.accessibilityLabel).toBeUndefined();
    expect(bar.props.importantForAccessibility).toBe('no-hide-descendants');
  });
});
