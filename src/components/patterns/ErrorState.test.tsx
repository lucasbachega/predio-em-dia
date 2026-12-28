import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithUi } from '@tests/render-ui';

import { ErrorState } from './ErrorState';

describe('ErrorState', () => {
  it('anuncia o erro e oferece tentar de novo', async () => {
    const onRetry = jest.fn();
    await renderWithUi(<ErrorState message="Não foi possível carregar." onRetry={onRetry} />);

    expect(screen.getByRole('alert')).toBeOnTheScreen();
    expect(screen.getByText('Algo deu errado')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('sem onRetry não mostra botão', async () => {
    await renderWithUi(
      <ErrorState title="Chamado não encontrado" message="Ele pode ter sido excluído." />,
    );
    expect(screen.getByText('Chamado não encontrado')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
