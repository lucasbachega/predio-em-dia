import { screen } from '@testing-library/react-native';

import { renderWithUi } from '../../../tests/render-ui';

import { OfflineBanner } from './OfflineBanner';

describe('OfflineBanner', () => {
  it('anuncia a falta de conexão quando visível', async () => {
    await renderWithUi(<OfflineBanner visible />);
    expect(screen.getByRole('alert')).toBeOnTheScreen();
    expect(
      screen.getByText('Sem internet. Suas alterações ficam salvas e são enviadas depois.'),
    ).toBeOnTheScreen();
  });

  it('não ocupa espaço quando online', async () => {
    await renderWithUi(<OfflineBanner visible={false} />);
    expect(screen.queryByTestId('offline-banner')).toBeNull();
  });
});
