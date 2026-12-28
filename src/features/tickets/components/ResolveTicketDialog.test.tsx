import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderWithUi } from '@tests/render-ui';

import { ResolveTicketDialog } from './ResolveTicketDialog';

describe('ResolveTicketDialog', () => {
  it('converte o custo em centavos e envia a observação', async () => {
    const onConfirm = jest.fn(() => Promise.resolve());
    await renderWithUi(<ResolveTicketDialog visible onDismiss={jest.fn()} onConfirm={onConfirm} />);

    await fireEvent.changeText(screen.getByLabelText('Custo (opcional)'), '150,00');
    await fireEvent.changeText(screen.getByLabelText('Observação (opcional)'), 'Troca do sensor');
    await fireEvent.press(screen.getByRole('button', { name: 'Resolver' }));

    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledWith({ costCents: 15_000, note: 'Troca do sensor' });
    });
  });

  it('cancelar fecha sem confirmar', async () => {
    const onDismiss = jest.fn();
    const onConfirm = jest.fn(() => Promise.resolve());
    await renderWithUi(<ResolveTicketDialog visible onDismiss={onDismiss} onConfirm={onConfirm} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
