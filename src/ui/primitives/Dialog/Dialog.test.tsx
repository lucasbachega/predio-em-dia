import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithUi } from '../../../../tests/render-ui';
import { Text } from '../Text';

import { Dialog } from '.';

describe('Dialog', () => {
  it('mostra título, conteúdo e ações quando visível', async () => {
    const onConfirm = jest.fn();
    await renderWithUi(
      <Dialog
        visible
        title="Excluir chamado?"
        onDismiss={jest.fn()}
        actions={[
          { label: 'Cancelar', onPress: jest.fn() },
          { label: 'Excluir', onPress: onConfirm, variant: 'danger' },
        ]}
      >
        <Text>Esta ação não pode ser desfeita.</Text>
      </Dialog>,
    );

    expect(screen.getByRole('header', { name: 'Excluir chamado?' })).toBeOnTheScreen();
    expect(screen.getByText('Esta ação não pode ser desfeita.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('não renderiza nada quando invisível', async () => {
    await renderWithUi(
      <Dialog visible={false} title="Oculto" onDismiss={jest.fn()} actions={[]} />,
    );
    expect(screen.queryByText('Oculto')).toBeNull();
  });
});
