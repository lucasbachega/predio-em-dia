import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { Button, Text } from '@/components';
import { renderWithTickets } from '@tests/render-tickets';
import { createTicketsHarness, TICKET_FORM } from '@tests/support/tickets';

import type { TicketId } from '../model';

import { useTicketList } from './TicketsProvider';
import { useIsSavingTicket, useReopenTicket, useResolveTicket } from './useTicketActions';

function Actions({ id }: { readonly id: TicketId }) {
  const list = useTicketList();
  const resolve = useResolveTicket(id);
  const reopen = useReopenTicket(id);
  const saving = useIsSavingTicket(id);
  const status = list.data?.find((view) => view.ticket.id === id)?.ticket.status ?? '—';
  return (
    <>
      <Text>{`status: ${status}`}</Text>
      <Text>{saving ? 'salvando' : 'livre'}</Text>
      <Button
        label="Resolver"
        onPress={() => {
          resolve.mutate({ costCents: null, note: null });
        }}
      />
      <Button
        label="Reabrir"
        onPress={() => {
          reopen.mutate();
        }}
      />
    </>
  );
}

describe('useTicketActions', () => {
  it('a escrita aparece na tela, mesmo sem internet', async () => {
    const harness = await createTicketsHarness();
    const ticket = await harness.service.create(TICKET_FORM);
    await renderWithTickets(<Actions id={ticket.id} />, { harness, online: false });
    expect(await screen.findByText('status: open')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Resolver' }));

    expect(await screen.findByText('status: resolved')).toBeOnTheScreen();
    expect(screen.getByText('livre')).toBeOnTheScreen();
  });

  it('regra violada vira aviso e não mexe na tela', async () => {
    const harness = await createTicketsHarness();
    const ticket = await harness.service.create(TICKET_FORM);
    await renderWithTickets(<Actions id={ticket.id} />, { harness });
    await screen.findByText('status: open');

    await fireEvent.press(screen.getByRole('button', { name: 'Reabrir' }));

    expect(
      await screen.findByText('Essa mudança de status não é permitida para este chamado.'),
    ).toBeOnTheScreen();
    await waitFor(() => {
      expect(screen.getByText('livre')).toBeOnTheScreen();
    });
    expect(screen.getByText('status: open')).toBeOnTheScreen();
  });
});
