import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen } from '@testing-library/react-native';

import { createFakeAuthService, SESSION } from '../../tests/fakes/auth-service';
import { renderWithUi } from '../../tests/render-ui';
import { createTicketsHarness } from '../../tests/support/tickets';
import { createChangeBus } from '@/core/change-bus';
import { AuthProvider, useAuth } from '@/features/auth';
import { useTicketService } from '@/features/tickets';
import { Text } from '@/ui';

import { AppServicesContext, type SignedInServices } from './AppServicesContext';
import { SignedInGate } from './SignedInGate';

// No app, a rota protegida garante a sessão; aqui o teste espera ela carregar.
function WhenSignedIn({ children }: { readonly children: React.ReactNode }) {
  return useAuth().state.status === 'signedIn' ? children : null;
}

function Child() {
  useTicketService();
  return <Text>Dados prontos</Text>;
}

async function renderGate(openUserServices: SignedInServices['openUserServices']) {
  const auth = createFakeAuthService({ getSession: () => Promise.resolve(SESSION) });
  await renderWithUi(
    <AppServicesContext.Provider value={{ changes: createChangeBus(), openUserServices }}>
      <QueryClientProvider client={new QueryClient()}>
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
    const harness = await createTicketsHarness();
    const open = jest.fn(() => Promise.resolve({ tickets: harness.service }));

    await renderGate(open);

    expect(await screen.findByText('Dados prontos')).toBeOnTheScreen();
    expect(open).toHaveBeenCalledWith(SESSION.userId);
  });

  it('falha ao abrir mostra erro com tentar de novo', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const harness = await createTicketsHarness();
    const open = jest
      .fn<Promise<{ tickets: typeof harness.service }>, [string]>()
      .mockRejectedValueOnce(new Error('sem espaço'))
      .mockResolvedValue({ tickets: harness.service });

    await renderGate(open);

    expect(await screen.findByText('Não foi possível abrir os dados')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText('Dados prontos')).toBeOnTheScreen();
  });
});
