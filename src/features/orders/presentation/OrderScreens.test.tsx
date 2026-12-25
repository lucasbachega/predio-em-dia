import { fireEvent, screen, within } from '@testing-library/react-native';

import { PROFESSIONALS } from '../../../../tests/fakes/orders-gateway';
import { renderWithTickets } from '../../../../tests/render-tickets';
import { createSyncHarness, userServicesFor } from '../../../../tests/support/sync';
import { TICKET_FORM } from '../../../../tests/support/tickets';

import { OrderSummaryScreen } from './OrderSummaryScreen';
import { ProfessionalsScreen } from './ProfessionalsScreen';
import { RequestServiceScreen } from './RequestServiceScreen';

function professional(index: number) {
  const found = PROFESSIONALS[index];
  if (found === undefined) throw new Error('catálogo de teste incompleto');
  return found;
}
const AGIL = professional(0);
const PINHEIRO = professional(1);

async function setup({ online = true } = {}) {
  const harness = await createSyncHarness({ online });
  const ticket = await harness.service.create(TICKET_FORM);
  return { harness, ticket };
}

describe('ProfessionalsScreen', () => {
  it('lista os profissionais da categoria, melhor avaliado primeiro, e abre o escolhido', async () => {
    const { harness, ticket } = await setup();
    const onSelect = jest.fn();
    await renderWithTickets(
      <ProfessionalsScreen
        ticket={ticket}
        categoryLabel="Portões e serralheria"
        onSelect={onSelect}
      />,
      { harness },
    );

    const cards = await screen.findAllByLabelText(/a partir de/);
    expect(cards.map((card) => card.props.accessibilityLabel as string)).toEqual([
      expect.stringMatching(
        /^Serralheria Pinheiro, nota 4,8 \(64 avaliações\), Zona Oeste, a partir de R\$\s180,00$/,
      ),
      expect.stringMatching(/^Portões Ágil, nota 4,5/),
    ]);

    await fireEvent.press(screen.getByTestId(`professional-${AGIL.id}`));
    expect(onSelect).toHaveBeenCalledWith(AGIL.id);
  });

  it('busca sem acento e avisa quando nada combina', async () => {
    const { harness, ticket } = await setup();
    await renderWithTickets(
      <ProfessionalsScreen ticket={ticket} categoryLabel="Portões" onSelect={jest.fn()} />,
      { harness },
    );
    await screen.findByText('Serralheria Pinheiro');

    await fireEvent.changeText(screen.getByLabelText('Buscar profissional pelo nome'), 'agil');
    expect(screen.queryByText('Serralheria Pinheiro')).toBeNull();
    expect(screen.getByText('Portões Ágil')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Buscar profissional pelo nome'), 'xyz');
    expect(screen.getByText('Nenhum profissional encontrado para "xyz"')).toBeOnTheScreen();
  });

  it('offline explica que o catálogo precisa de internet e carrega ao tentar de novo online', async () => {
    const { harness, ticket } = await setup({ online: false });
    await renderWithTickets(
      <ProfessionalsScreen ticket={ticket} categoryLabel="Portões" onSelect={jest.fn()} />,
      { harness },
    );

    expect(
      await screen.findByText('Sem conexão. Chamar um profissional precisa de internet.'),
    ).toBeOnTheScreen();

    harness.connectivity.set(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText('Serralheria Pinheiro')).toBeOnTheScreen();
  });
});

describe('RequestServiceScreen', () => {
  const TODAY = new Date(2026, 11, 24, 22, 0);

  async function renderRequest(options: { online?: boolean } = {}) {
    const { harness, ticket } = await setup(options);
    const onDone = jest.fn();
    const view = await renderWithTickets(
      <RequestServiceScreen
        ticket={ticket}
        professionalId={PINHEIRO.id}
        today={TODAY}
        onDone={onDone}
      />,
      { harness },
    );
    return { ...view, ticket, onDone };
  }

  it('pede a data e confirma o pedido de um chamado criado offline, já sincronizando', async () => {
    const { harness, ticket, onDone, fakeOrders } = await renderRequest();
    expect(await screen.findByText('Serralheria Pinheiro')).toBeOnTheScreen();
    expect(screen.queryByTestId('order-date-2026-12-24')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar pedido' }));
    expect(await screen.findByText('Escolha uma data')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('order-date-2026-12-26'));
    await fireEvent.press(screen.getByLabelText('Tarde'));
    await fireEvent.changeText(screen.getByLabelText('Observação (opcional)'), 'Portaria às 8h');
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar pedido' }));

    expect(await screen.findByText(/^Pedido enviado\. Protocolo PD-/)).toBeOnTheScreen();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect([...fakeOrders.orders.values()]).toEqual([
      expect.objectContaining({
        ticketId: ticket.id,
        preferredDate: '2026-12-26',
        preferredPeriod: 'afternoon',
        notes: 'Portaria às 8h',
      }),
    ]);
    expect((await harness.service.get(ticket.id))?.ticket.status).toBe('in_progress');
  });

  it('erro do servidor aparece e o pedido não segue', async () => {
    const { harness, ticket, onDone } = await renderRequest();
    await harness.engine.syncNow();
    harness.server.editElsewhere(ticket.id, { status: 'resolved' });
    await screen.findByText('Serralheria Pinheiro');

    await fireEvent.press(screen.getByTestId('order-date-2026-12-26'));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar pedido' }));

    expect(
      await screen.findByText('Este chamado não está mais aberto; talvez já tenha um pedido.'),
    ).toBeOnTheScreen();
    expect(onDone).not.toHaveBeenCalled();
  });
});

describe('OrderSummaryScreen', () => {
  async function withOrder() {
    const { harness, ticket } = await setup();
    await harness.engine.syncNow();
    const user = userServicesFor(harness);
    const created = await user.fakeOrders.gateway.requestService({
      ticketId: ticket.id,
      professionalId: PINHEIRO.id,
      preferredDate: '2026-12-26',
      preferredPeriod: 'morning',
      notes: 'Portaria às 8h',
    });
    if (!created.ok) throw new Error('pedido de teste falhou');
    const onCancelled = jest.fn();
    await renderWithTickets(<OrderSummaryScreen ticket={ticket} onCancelled={onCancelled} />, {
      harness,
      user,
    });
    await screen.findByTestId('order-protocol');
    return { harness, ticket, protocol: created.value.protocol, onCancelled };
  }

  it('sem pedido ativo, explica', async () => {
    const { harness, ticket } = await setup();
    await renderWithTickets(<OrderSummaryScreen ticket={ticket} onCancelled={jest.fn()} />, {
      harness,
    });
    expect(await screen.findByText('Nenhum pedido ativo para este chamado')).toBeOnTheScreen();
  });

  it('mostra o protocolo e os dados do pedido', async () => {
    const { protocol } = await withOrder();
    expect(screen.getByTestId('order-protocol')).toHaveTextContent(protocol);
    expect(screen.getByText(/sábado, 26 de dezembro de 2026 · Manhã/)).toBeOnTheScreen();
    expect(screen.getByText(/^A partir de R\$\s180,00$/)).toBeOnTheScreen();
    expect(screen.getByText('Portaria às 8h')).toBeOnTheScreen();
  });

  it('cancelar depois de confirmar devolve o chamado para aberto', async () => {
    const { harness, ticket, onCancelled } = await withOrder();

    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar pedido' }));
    const dialog = await screen.findByTestId('confirm-cancel-order');
    await fireEvent.press(within(dialog).getByRole('button', { name: 'Cancelar pedido' }));

    expect(
      await screen.findByText('Pedido cancelado. O chamado voltou para aberto.'),
    ).toBeOnTheScreen();
    expect(onCancelled).toHaveBeenCalledTimes(1);
    expect((await harness.service.get(ticket.id))?.ticket.status).toBe('open');
  });
});
