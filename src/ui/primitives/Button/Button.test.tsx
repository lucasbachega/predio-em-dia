import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithUi } from '../../../../tests/render-ui';

import { Button } from '.';

describe('Button', () => {
  it('é um botão acessível pelo rótulo e chama onPress', async () => {
    const onPress = jest.fn();
    await renderWithUi(<Button label="Salvar" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('desabilitado não dispara onPress e anuncia o estado', async () => {
    const onPress = jest.fn();
    await renderWithUi(<Button label="Salvar" onPress={onPress} disabled />);

    const button = screen.getByRole('button', { name: 'Salvar' });
    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
  });

  it('carregando bloqueia o toque e anuncia que está carregando', async () => {
    const onPress = jest.fn();
    await renderWithUi(<Button label="Confirmar" onPress={onPress} loading />);

    const button = screen.getByRole('button', { name: 'Confirmar, carregando' });
    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
  });

  it.each(['primary', 'secondary', 'tertiary', 'danger', 'destructive'] as const)(
    'renderiza a variante %s',
    async (variant) => {
      await renderWithUi(<Button label="Ação" onPress={jest.fn()} variant={variant} icon="add" />);
      expect(screen.getByRole('button', { name: 'Ação' })).toBeOnTheScreen();
    },
  );
});
