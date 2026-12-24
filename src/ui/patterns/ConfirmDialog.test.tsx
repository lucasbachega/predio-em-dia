import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithUi } from '../../../tests/render-ui';

import { ConfirmDialog } from './ConfirmDialog';

const BASE = {
  visible: true,
  title: 'Excluir chamado?',
  message: 'O chamado sai da lista.',
  confirmLabel: 'Excluir',
  destructive: true,
};

describe('ConfirmDialog', () => {
  it('confirma e cancela', async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    await renderWithUi(<ConfirmDialog {...BASE} onConfirm={onConfirm} onCancel={onCancel} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('durante o carregamento bloqueia o cancelamento e anuncia', async () => {
    const onCancel = jest.fn();
    await renderWithUi(
      <ConfirmDialog {...BASE} loading onConfirm={jest.fn()} onCancel={onCancel} />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Excluir, carregando' })).toBeDisabled();
  });
});
