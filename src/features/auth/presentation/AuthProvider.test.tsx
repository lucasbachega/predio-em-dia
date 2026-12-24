import { fireEvent, screen } from '@testing-library/react-native';

import {
  createFakeAuthService,
  createFakeConnectivity,
  SESSION,
} from '../../../../tests/fakes/auth-service';
import { renderWithAuth } from '../../../../tests/render-auth';
import { Button, Text } from '@/ui';

import { useAuth } from './AuthProvider';

function Probe(): React.JSX.Element {
  const { state, signOut } = useAuth();
  return (
    <>
      <Text testID="status">
        {state.status === 'signedIn' ? `in:${state.session.email}` : state.status}
      </Text>
      <Button label="Sair" onPress={() => void signOut()} />
    </>
  );
}

describe('AuthProvider', () => {
  it('começa carregando e passa para logado com a sessão guardada', async () => {
    const service = createFakeAuthService({ getSession: () => Promise.resolve(SESSION) });
    await renderWithAuth(<Probe />, { service, connectivity: createFakeConnectivity() });

    expect(await screen.findByText(`in:${SESSION.email}`)).toBeOnTheScreen();
  });

  it('sem sessão guardada fica deslogado', async () => {
    await renderWithAuth(<Probe />, {
      service: createFakeAuthService(),
      connectivity: createFakeConnectivity(),
    });
    expect(await screen.findByText('signedOut')).toBeOnTheScreen();
  });

  it('erro ao ler a sessão não trava o app em "carregando"', async () => {
    const service = createFakeAuthService({ getSession: () => Promise.reject(new Error('disco')) });
    await renderWithAuth(<Probe />, { service, connectivity: createFakeConnectivity() });
    expect(await screen.findByText('signedOut')).toBeOnTheScreen();
  });

  it('segue as mudanças de sessão vindas do gateway', async () => {
    const service = createFakeAuthService({ getSession: () => Promise.resolve(SESSION) });
    await renderWithAuth(<Probe />, { service, connectivity: createFakeConnectivity() });
    await screen.findByText(`in:${SESSION.email}`);

    await (async () => {
      service.emit(null);
      await Promise.resolve();
    })();

    expect(await screen.findByText('signedOut')).toBeOnTheScreen();
  });

  it('sair chama o serviço e volta para deslogado', async () => {
    const service = createFakeAuthService({ getSession: () => Promise.resolve(SESSION) });
    await renderWithAuth(<Probe />, { service, connectivity: createFakeConnectivity() });
    await screen.findByText(`in:${SESSION.email}`);

    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));

    expect(service.signOut).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('signedOut')).toBeOnTheScreen();
  });
});
