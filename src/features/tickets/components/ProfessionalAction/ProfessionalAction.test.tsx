import { fireEvent, screen } from '@testing-library/react-native';

import { aTicket } from '@tests/factories/ticket';
import { renderWithUi } from '@tests/render-ui';

import { ProfessionalAction } from './ProfessionalAction';

describe('ProfessionalAction', () => {
  it('chamado aberto e online: chama profissional', async () => {
    const onRequestProfessional = jest.fn();
    await renderWithUi(
      <ProfessionalAction
        ticket={aTicket({ status: 'open' })}
        online
        onRequestProfessional={onRequestProfessional}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Chamar profissional' }));
    expect(onRequestProfessional).toHaveBeenCalledTimes(1);
  });

  it('sem internet o botão fica desabilitado', async () => {
    await renderWithUi(
      <ProfessionalAction
        ticket={aTicket({ status: 'open' })}
        online={false}
        onRequestProfessional={jest.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Chamar profissional' })).toBeDisabled();
  });

  it('em andamento mostra o pedido; resolvido não mostra nada', async () => {
    const onViewOrder = jest.fn();
    const view = await renderWithUi(
      <ProfessionalAction
        ticket={aTicket({ status: 'in_progress' })}
        online
        onViewOrder={onViewOrder}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Ver pedido' }));
    expect(onViewOrder).toHaveBeenCalledTimes(1);

    await view.rerender(
      <ProfessionalAction
        ticket={aTicket({ status: 'resolved' })}
        online
        onViewOrder={jest.fn()}
      />,
    );
    expect(screen.queryByRole('button')).toBeNull();
  });
});
