import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithUi } from '@tests/render-ui';
import { Text } from '../../primitives/Text';

import { ScreenState, screenStatus, type ScreenStatus } from './ScreenState';

const EMPTY = {
  title: 'Nenhum chamado aberto',
  message: 'Tudo em dia!',
  action: { label: 'Novo chamado', onPress: jest.fn() },
};

async function renderStatus(status: ScreenStatus, onRetry = jest.fn()) {
  await renderWithUi(
    <ScreenState
      status={status}
      empty={EMPTY}
      error={{ message: 'Não foi possível carregar os chamados.', onRetry }}
    >
      <Text>Conteúdo pronto</Text>
    </ScreenState>,
  );
}

describe('ScreenState', () => {
  it('carregando: anuncia "Carregando" e não mostra o conteúdo', async () => {
    await renderStatus('loading');
    expect(screen.getByRole('progressbar', { name: 'Carregando' })).toBeOnTheScreen();
    expect(screen.queryByText('Conteúdo pronto')).toBeNull();
  });

  it('erro: mostra a mensagem e permite tentar de novo', async () => {
    const onRetry = jest.fn();
    await renderStatus('error', onRetry);

    expect(screen.getByRole('alert')).toBeOnTheScreen();
    expect(screen.getByText('Não foi possível carregar os chamados.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('vazio: mostra título, mensagem e ação', async () => {
    await renderStatus('empty');
    expect(screen.getByText('Nenhum chamado aberto')).toBeOnTheScreen();
    expect(screen.getByText('Tudo em dia!')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Novo chamado' })).toBeOnTheScreen();
  });

  it('pronto: mostra só o conteúdo', async () => {
    await renderStatus('ready');
    expect(screen.getByText('Conteúdo pronto')).toBeOnTheScreen();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('erro sem detalhes usa uma mensagem padrão', async () => {
    await renderWithUi(
      <ScreenState status="error" empty={EMPTY}>
        <Text>x</Text>
      </ScreenState>,
    );
    expect(screen.getByText('Não foi possível carregar.')).toBeOnTheScreen();
  });
});

describe('screenStatus', () => {
  it.each([
    [{ isPending: true, isError: true }, true, 'loading'],
    [{ isPending: false, isError: true }, true, 'error'],
    [{ isPending: false, isError: false }, true, 'empty'],
    [{ isPending: false, isError: false }, false, 'ready'],
  ] as const)('%o, vazio=%s → %s', (query, isEmpty, expected) => {
    expect(screenStatus(query, isEmpty)).toBe(expected);
  });
});
