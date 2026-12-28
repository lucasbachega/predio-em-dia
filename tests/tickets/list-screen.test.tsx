import { act, fireEvent, screen, within } from '@testing-library/react-native';

import { aTicketRecord } from '@tests/factories/ticket';
import { renderWithTickets } from '@tests/render-tickets';
import { createTicketsHarness, TICKET_FORM } from '@tests/support/tickets';

import { TicketListScreen } from '@/features/tickets/screens/TicketListScreen';

describe('TicketListScreen', () => {
  it('sem chamados mostra o vazio com atalho para criar', async () => {
    const onCreate = jest.fn();
    await renderWithTickets(<TicketListScreen onOpen={jest.fn()} onCreate={onCreate} />);

    expect(await screen.findByText('Tudo em dia')).toBeOnTheScreen();
    const empty = screen.getByTestId('empty-state');
    await fireEvent.press(within(empty).getByRole('button', { name: 'Novo chamado' }));

    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it('lista vazia também atualiza ao puxar para baixo', async () => {
    const { harness } = await renderWithTickets(
      <TicketListScreen onOpen={jest.fn()} onCreate={jest.fn()} />,
    );
    await screen.findByText('Tudo em dia');
    // Outro celular criou um chamado; puxar a lista traz do servidor.
    harness.server.seed(aTicketRecord({ title: 'Vazamento no 3º andar' }));

    const list = screen.getByTestId('ticket-list-scroll');
    await act(async () => {
      (list.props.refreshControl as { props: { onRefresh: () => void } }).props.onRefresh();
      await Promise.resolve();
    });

    expect(await screen.findByText('Vazamento no 3º andar')).toBeOnTheScreen();
  });

  it('lista os abertos por urgência, com selo de pendente e contagem nas abas', async () => {
    const harness = await createTicketsHarness();
    await harness.service.create({ ...TICKET_FORM, title: 'Pintura do hall', urgency: 'low' });
    await harness.service.create({ ...TICKET_FORM, title: 'Vazamento na caixa', urgency: 'high' });
    const resolved = await harness.service.create({ ...TICKET_FORM, title: 'Lâmpada da escada' });
    await harness.service.resolve(resolved.id, { costCents: null, note: null });

    await renderWithTickets(<TicketListScreen onOpen={jest.fn()} onCreate={jest.fn()} />, {
      harness,
    });

    const cards = await screen.findAllByLabelText(/pendente de envio$/);
    expect(cards.map((card) => card.props.accessibilityLabel as string)).toEqual([
      'Vazamento na caixa, Garagem, urgência alta, pendente de envio',
      'Pintura do hall, Garagem, urgência baixa, pendente de envio',
    ]);
    expect(screen.getByLabelText('Abertos (2)')).toBeOnTheScreen();
    expect(screen.getByLabelText('Resolvidos (1)')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Resolvidos (1)'));
    expect(await screen.findByText('Lâmpada da escada')).toBeOnTheScreen();
    expect(screen.queryByText('Vazamento na caixa')).toBeNull();
  });

  it('abre o chamado tocado', async () => {
    const harness = await createTicketsHarness();
    const ticket = await harness.service.create(TICKET_FORM);
    const onOpen = jest.fn();
    await renderWithTickets(<TicketListScreen onOpen={onOpen} onCreate={jest.fn()} />, { harness });

    await fireEvent.press(await screen.findByTestId(`ticket-${ticket.id}`));

    expect(onOpen).toHaveBeenCalledWith(ticket.id);
  });

  it('atualiza sozinha quando um chamado é criado em outra tela', async () => {
    const { harness } = await renderWithTickets(
      <TicketListScreen onOpen={jest.fn()} onCreate={jest.fn()} />,
    );
    await screen.findByText('Tudo em dia');

    await harness.service.create({ ...TICKET_FORM, title: 'Interfone mudo' });

    expect(await screen.findByText('Interfone mudo')).toBeOnTheScreen();
  });

  it('offline mostra a tarja no topo e a lista continua funcionando', async () => {
    const harness = await createTicketsHarness();
    await harness.service.create(TICKET_FORM);
    await renderWithTickets(<TicketListScreen onOpen={jest.fn()} onCreate={jest.fn()} />, {
      harness,
      online: false,
    });

    expect(screen.getByTestId('offline-banner')).toBeOnTheScreen();
    expect(await screen.findByText(TICKET_FORM.title)).toBeOnTheScreen();
  });

  it('erro ao ler o banco mostra a saída de tentar de novo', async () => {
    const harness = await createTicketsHarness();
    await harness.db.exec('DROP TABLE tickets');
    jest.spyOn(console, 'error').mockImplementation(() => undefined);

    await renderWithTickets(<TicketListScreen onOpen={jest.fn()} onCreate={jest.fn()} />, {
      harness,
    });

    expect(await screen.findByText('Não foi possível carregar os chamados.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeOnTheScreen();
  });

  it('marca o que aguarda conexão e, ao puxar para atualizar online, envia e limpa a marca', async () => {
    const { harness } = await renderWithTickets(
      <TicketListScreen onOpen={jest.fn()} onCreate={jest.fn()} />,
      { online: false },
    );
    await harness.service.create(TICKET_FORM);
    await harness.engine.syncNow();

    expect(await screen.findByLabelText(/pendente de envio$/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Envio: Pendente')).toBeOnTheScreen();

    harness.connectivity.set(true);
    const list = screen.getByTestId('ticket-list-scroll');
    await act(async () => {
      await (
        list.props.refreshControl as { props: { onRefresh: () => Promise<void> } }
      ).props.onRefresh();
    });

    expect(screen.queryByTestId('sync-alert')).toBeNull();
    expect(
      await screen.findByLabelText('Portão da garagem travando, Garagem, urgência alta'),
    ).toBeOnTheScreen();
    expect(harness.server.tickets.size).toBe(1);
  });
});
