import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithUi } from '@tests/render-ui';

import { EmptyState } from './EmptyState';

describe('EmptyState', () => {
  it('mostra título, mensagem e a ação', async () => {
    const onPress = jest.fn();
    await renderWithUi(
      <EmptyState
        title="Tudo em dia"
        message="Nenhum chamado aberto."
        action={{ label: 'Novo chamado', onPress }}
      />,
    );

    expect(screen.getByRole('header', { name: 'Tudo em dia' })).toBeOnTheScreen();
    expect(screen.getByText('Nenhum chamado aberto.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Novo chamado' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('sem ação não mostra botão', async () => {
    await renderWithUi(<EmptyState title="Nenhum chamado resolvido ainda" />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
