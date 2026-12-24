import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithTickets } from '../../../../tests/render-tickets';

import { NewTicketScreen } from './NewTicketScreen';

describe('NewTicketScreen', () => {
  it('mostra os erros de validação por campo e não salva', async () => {
    const onDone = jest.fn();
    const { harness } = await renderWithTickets(<NewTicketScreen onDone={onDone} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar chamado' }));

    expect(await screen.findByText('Use pelo menos 3 caracteres')).toBeOnTheScreen();
    expect(screen.getByText('Informe o local')).toBeOnTheScreen();
    expect(screen.getByText('Escolha uma categoria')).toBeOnTheScreen();
    expect(await harness.service.list()).toEqual([]);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('salva no aparelho, mesmo offline, e volta com a confirmação', async () => {
    const onDone = jest.fn();
    const { harness } = await renderWithTickets(<NewTicketScreen onDone={onDone} />, {
      online: false,
    });

    await fireEvent.changeText(screen.getByLabelText('Título'), 'Portão emperrado');
    await fireEvent.changeText(screen.getByLabelText('Local'), 'Entrada');
    await fireEvent.press(
      screen.getByRole('button', { name: 'Categoria: nenhuma opção escolhida' }),
    );
    await fireEvent.press(await screen.findByText('Portões e serralheria'));
    await fireEvent.press(screen.getByLabelText('Alta'));
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar chamado' }));

    expect(await screen.findByText('Chamado criado')).toBeOnTheScreen();
    expect(onDone).toHaveBeenCalledTimes(1);
    const [view] = await harness.service.list();
    expect(view).toMatchObject({
      ticket: {
        title: 'Portão emperrado',
        location: 'Entrada',
        category: 'gates',
        urgency: 'high',
        description: null,
      },
      sync: 'pending',
    });
  });
});
