import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderWithUi } from '@tests/render-ui';

import { TicketForm } from './TicketForm';

describe('TicketForm', () => {
  it('valida os campos obrigatórios antes de enviar', async () => {
    const onSubmit = jest.fn((_values: unknown) => Promise.resolve());
    await renderWithUi(
      <TicketForm defaultValues={{}} submitLabel="Salvar chamado" onSubmit={onSubmit} />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar chamado' }));

    expect(await screen.findByText('Informe o local')).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('envia os valores já validados, com urgência média por padrão', async () => {
    const onSubmit = jest.fn((_values: unknown) => Promise.resolve());
    await renderWithUi(
      <TicketForm
        defaultValues={{ category: 'electrical' }}
        submitLabel="Salvar chamado"
        onSubmit={onSubmit}
      />,
    );

    await fireEvent.changeText(screen.getByLabelText('Título'), 'Lâmpada da escada');
    await fireEvent.changeText(screen.getByLabelText('Local'), 'Escada, 2º andar');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar chamado' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      title: 'Lâmpada da escada',
      location: 'Escada, 2º andar',
      category: 'electrical',
      urgency: 'medium',
      description: null,
    });
  });
});
