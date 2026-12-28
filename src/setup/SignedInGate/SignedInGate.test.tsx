import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen } from '@testing-library/react-native';

import { createFakeAuthService, SESSION } from '@tests/fakes/auth-service';
import { renderWithUi } from '@tests/render-ui';
import { createSyncHarness, userServicesFor } from '@tests/support/sync';
import { TICKET_FORM } from '@tests/support/tickets';
import { createChangeBus } from '@/modules/core/change-bus';
import { AuthProvider, useAuth } from '@/features/auth';
import { useTicketService } from '@/features/tickets';
import { Text } from '@/components';

import { AppServicesContext, type SignedInServices } from '../AppServicesContext';
import { SignedInGate } from './SignedInGate';
import { createTestQueryClient } from '@tests/support/query-client';

// No app, a rota protegida garante a sessão; aqui o teste espera ela carregar.
function WhenSignedIn({ children }: { readonly children: React.ReactNode }) {
  return useAuth().state.status === 'signedIn' ? children : null;
}

function Child() {
  useTicketService();
  return <Text>Dados prontos</Text>;
}

async function renderGate(
  openUserServices: SignedInServices['openUserServices'],
  changes = createChangeBus(),
) {
  const auth = createFakeAuthService({ getSession: () => Promise.resolve(SESSION) });
  await renderWithUi(
    <AppServicesContext.Provider value={{ changes, openUserServices }}>
      <QueryClientProvider client={createTestQueryClient()}>
        <AuthProvider service={auth}>
          <WhenSignedIn>
            <SignedInGate>
              <Child />
            </SignedInGate>
          </WhenSignedIn>
        </AuthProvider>
      </QueryClientProvider>
    </AppServicesContext.Provider>,
  );
}

describe('SignedInGate', () => {
  it('abre os dados do usuário da sessão antes de mostrar as telas', async () => {
    const harness = await createSyncHarness();
    const { services } = userServicesFor(harness);
    const open = jest.fn(() => Promise.resolve(services));

    await renderGate(open);

    expect(await screen.findByText('Dados prontos')).toBeOnTheScreen();
    expect(open).toHaveBeenCalledWith(SESSION.userId);
  });

  it('falha ao abrir mostra erro com tentar de novo', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const harness = await createSyncHarness();
    const { services } = userServicesFor(harness);
    const open = jest
      .fn<Promise<typeof services>, [string]>()
      .mockRejectedValueOnce(new Error('sem espaço'))
      .mockResolvedValue(services);

    await renderGate(open);

    expect(await screen.findByText('Não foi possível abrir seus chamados')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText('Dados prontos')).toBeOnTheScreen();
  });

  it('inicia a fila e mostra os avisos de conflito', async () => {
    const harness = await createSyncHarness();
    const ticket = await harness.service.create(TICKET_FORM);
    await harness.engine.syncNow();
    harness.server.editElsewhere(ticket.id, { deletedAt: '2026-12-24T15:00:00.000Z' });
    await harness.service.update(ticket.id, { ...TICKET_FORM, title: 'Editado aqui' });
    const { services } = userServicesFor(harness);

    await renderGate(() => Promise.resolve(services), harness.changes);

    expect(
      await screen.findByText('Um chamado que você editou foi excluído em outro celular.'),
    ).toBeOnTheScreen();
    expect(await harness.service.get(ticket.id)).toBeNull();
  });
});
