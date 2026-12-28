import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithUi } from '@tests/render-ui';

import { IconButton } from './IconButton';

describe('IconButton', () => {
  it('tem rótulo acessível e responde ao toque', async () => {
    const onPress = jest.fn();
    await renderWithUi(<IconButton icon="edit" label="Editar chamado" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Editar chamado' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('desabilitado não responde', async () => {
    const onPress = jest.fn();
    await renderWithUi(
      <IconButton icon="edit" label="Editar chamado" onPress={onPress} disabled />,
    );

    const button = screen.getByRole('button', { name: 'Editar chamado' });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});
