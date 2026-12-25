import { fireEvent, screen, within } from '@testing-library/react-native';

import { renderWithTickets } from '../../../../tests/render-tickets';
import { createSyncHarness } from '../../../../tests/support/sync';
import { createTicketsHarness, TICKET_FORM } from '../../../../tests/support/tickets';
import type { TicketId } from '../domain';

import { TicketDetailScreen } from './TicketDetailScreen';

async function setup() {
  const harness = await createTicketsHarness();
  const ticket = await harness.service.create(TICKET_FORM);
  const onDeleted = jest.fn();
  const onEdit = jest.fn();
  await renderWithTickets(
    <TicketDetailScreen id={ticket.id} onEdit={onEdit} onDeleted={onDeleted} />,
    { harness },
  );
  await screen.findByText(TICKET_FORM.title);
  return { harness, ticket, onDeleted, onEdit };
}

describe('TicketDetailScreen', () => {
  it('mostra dados, status, urgência e o selo de pendente', async () => {
    await setup();
    expect(screen.getByLabelText('Status: Aberto')).toBeOnTheScreen();
    expect(screen.getByText('Urgência alta')).toBeOnTheScreen();
    expect(screen.getByLabelText('Sincronização: Pendente')).toBeOnTheScreen();
    expect(screen.getByText('Portões e serralheria')).toBeOnTheScreen();
  });

  it('resolve com custo e observação, e reabre limpando a resolução', async () => {
    const { harness, ticket } = await setup();

    await fireEvent.press(screen.getByRole('button', { name: 'Marcar como resolvido' }));
    await fireEvent.changeText(await screen.findByLabelText('Custo (opcional)'), '1.250,00');
    await fireEvent.changeText(screen.getByLabelText('Observação (opcional)'), 'Troca do motor');
    await fireEvent.press(screen.getByRole('button', { name: 'Resolver' }));

    expect(await screen.findByLabelText('Status: Resolvido')).toBeOnTheScreen();
    expect(screen.getByText(/^R\$\s1\.250,00$/)).toBeOnTheScreen();
    expect(screen.getByText('Troca do motor')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Reabrir chamado' }));
    expect(await screen.findByLabelText('Status: Aberto')).toBeOnTheScreen();
    expect((await harness.service.get(ticket.id))?.ticket.resolutionCostCents).toBeNull();
  });

  it('custo inválido fica no diálogo com a mensagem', async () => {
    await setup();
    await fireEvent.press(screen.getByRole('button', { name: 'Marcar como resolvido' }));
    await fireEvent.changeText(await screen.findByLabelText('Custo (opcional)'), 'abc');
    await fireEvent.press(screen.getByRole('button', { name: 'Resolver' }));

    expect(
      await screen.findByText('Use um valor como 150,00 (até R$ 999.999,99)'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Status: Aberto')).toBeOnTheScreen();
  });

  it('exclui depois de confirmar e permite desfazer', async () => {
    const { harness, ticket, onDeleted } = await setup();

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));
    const dialog = await screen.findByTestId('confirm-delete');
    expect(
      within(dialog).getByText('Você pode desfazer logo depois de excluir.'),
    ).toBeOnTheScreen();
    await fireEvent.press(within(dialog).getByRole('button', { name: 'Excluir' }));

    expect(onDeleted).toHaveBeenCalledTimes(1);
    expect(await harness.service.get(ticket.id)).toBeNull();
    expect(await screen.findByText('Chamado excluído')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Desfazer'));
    expect(await screen.findByLabelText('Status: Aberto')).toBeOnTheScreen();
    expect(await harness.service.get(ticket.id)).toMatchObject({ sync: 'pending' });
  });

  it('cancelar a exclusão mantém o chamado', async () => {
    const { harness, ticket, onDeleted } = await setup();

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));
    const dialog = await screen.findByTestId('confirm-delete');
    await fireEvent.press(within(dialog).getByRole('button', { name: 'Cancelar' }));

    expect(onDeleted).not.toHaveBeenCalled();
    expect(await harness.service.get(ticket.id)).not.toBeNull();
  });

  it('editar chama a navegação', async () => {
    const { onEdit } = await setup();
    await fireEvent.press(screen.getByRole('button', { name: 'Editar' }));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('em andamento não pode ser excluído e explica o motivo', async () => {
    const harness = await createTicketsHarness();
    const ticket = await harness.service.create(TICKET_FORM);
    await harness.db.run(
      "UPDATE tickets SET status = 'in_progress', assigned_professional_name = 'Carlos Serralheiro'",
    );
    await renderWithTickets(
      <TicketDetailScreen id={ticket.id} onEdit={jest.fn()} onDeleted={jest.fn()} />,
      { harness },
    );

    expect(await screen.findByText('Carlos Serralheiro')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Excluir' })).toBeDisabled();
    expect(
      screen.getByText('Chamado em andamento não pode ser excluído. Resolva primeiro.'),
    ).toBeOnTheScreen();
  });

  it('chamado inexistente mostra "não encontrado"', async () => {
    await renderWithTickets(
      <TicketDetailScreen
        id={'ffffffff-ffff-4fff-8fff-ffffffffffff' as TicketId}
        onEdit={jest.fn()}
        onDeleted={jest.fn()}
      />,
    );
    expect(await screen.findByText('Chamado não encontrado')).toBeOnTheScreen();
  });

  describe('falha ao enviar', () => {
    async function failed() {
      const harness = await createSyncHarness();
      const ticket = await harness.service.create(TICKET_FORM);
      await harness.engine.syncNow();
      await harness.service.update(ticket.id, { ...TICKET_FORM, title: 'Título rejeitado' });
      harness.server.fail({ kind: 'definitive', detail: 'invalid_transition' });
      await harness.engine.syncNow();
      await renderWithTickets(
        <TicketDetailScreen id={ticket.id} onEdit={jest.fn()} onDeleted={jest.fn()} />,
        { harness },
      );
      await screen.findByTestId('sync-failure');
      return { harness, ticket };
    }

    it('explica o erro e "tentar de novo" envia', async () => {
      const { harness, ticket } = await failed();
      expect(screen.getByText('O servidor não aceitou a mudança de status.')).toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));

      expect(await screen.findByText('Título rejeitado')).toBeOnTheScreen();
      expect(screen.queryByTestId('sync-failure')).toBeNull();
      expect(harness.server.tickets.get(ticket.id)?.title).toBe('Título rejeitado');
    });

    it('descartar volta para a versão do servidor depois de confirmar', async () => {
      await failed();

      await fireEvent.press(screen.getByRole('button', { name: 'Descartar alteração' }));
      const dialog = await screen.findByTestId('confirm-discard');
      await fireEvent.press(within(dialog).getByRole('button', { name: 'Descartar' }));

      expect(await screen.findByText('Alteração descartada')).toBeOnTheScreen();
      expect(await screen.findByText(TICKET_FORM.title)).toBeOnTheScreen();
      expect(screen.queryByTestId('sync-failure')).toBeNull();
    });

    it('offline não descarta e explica por quê', async () => {
      const { harness } = await failed();
      harness.connectivity.set(false);

      await fireEvent.press(screen.getByRole('button', { name: 'Descartar alteração' }));
      const dialog = await screen.findByTestId('confirm-discard');
      await fireEvent.press(within(dialog).getByRole('button', { name: 'Descartar' }));

      expect(
        await screen.findByText(
          'Conecte-se à internet para descartar: o app precisa buscar a versão do servidor.',
        ),
      ).toBeOnTheScreen();
    });
  });

  describe('chamar profissional', () => {
    it('chamado aberto: online chama; offline fica desabilitado com o motivo', async () => {
      const harness = await createSyncHarness();
      const ticket = await harness.service.create(TICKET_FORM);
      const onRequestProfessional = jest.fn();
      await renderWithTickets(
        <TicketDetailScreen
          id={ticket.id}
          onEdit={jest.fn()}
          onDeleted={jest.fn()}
          onRequestProfessional={onRequestProfessional}
          onViewOrder={jest.fn()}
        />,
        { harness },
      );

      await fireEvent.press(await screen.findByRole('button', { name: 'Chamar profissional' }));
      expect(onRequestProfessional).toHaveBeenCalledTimes(1);

      harness.connectivity.set(false);
      expect(
        await screen.findByText('Precisa de internet para chamar um profissional.'),
      ).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Chamar profissional' })).toBeDisabled();
    });

    it('chamado em andamento mostra "Ver pedido"', async () => {
      const harness = await createSyncHarness();
      const ticket = await harness.service.create(TICKET_FORM);
      await harness.db.run("UPDATE tickets SET status = 'in_progress'");
      const onViewOrder = jest.fn();
      await renderWithTickets(
        <TicketDetailScreen
          id={ticket.id}
          onEdit={jest.fn()}
          onDeleted={jest.fn()}
          onRequestProfessional={jest.fn()}
          onViewOrder={onViewOrder}
        />,
        { harness },
      );

      await fireEvent.press(await screen.findByRole('button', { name: 'Ver pedido' }));
      expect(onViewOrder).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('button', { name: 'Chamar profissional' })).toBeNull();
    });
  });
});
