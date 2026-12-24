import { screen } from '@testing-library/react-native';

import { renderWithUi } from '../../../../tests/render-ui';

import { Skeleton } from '.';

describe('Skeleton', () => {
  it('fica oculto para leitores de tela', async () => {
    await renderWithUi(<Skeleton width={120} height={20} />);
    expect(screen.queryByTestId('skeleton')).toBeNull();
    expect(screen.getByTestId('skeleton', { includeHiddenElements: true })).toBeOnTheScreen();
  });
});
