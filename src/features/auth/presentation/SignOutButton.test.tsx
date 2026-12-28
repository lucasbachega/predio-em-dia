import { fireEvent, screen } from '@testing-library/react-native';

import {
  createFakeAuthService,
  createFakeConnectivity,
  SESSION,
} from '../../../../tests/fakes/auth-service';
import { renderWithAuth } from '../../../../tests/render-auth';

import { SignOutButton } from './SignOutButton';

describe('SignOutButton', () => {
  it('avisa sobre alterações pendentes antes de sair', async () => {
    const service = createFakeAuthService({
      getSession: () => Promise.resolve(SESSION),
      pendingChangesCount: jest.fn(() => Promise.resolve(2)),
    });
    await renderWithAuth(<SignOutButton />, { service, connectivity: createFakeConnectivity() });

    await fireEvent.press(screen.getByRole('button', { name: 'Sair da conta' }));

    expect(
      await screen.findByText(
        'Você entrou como sindica@predio.dev. Você tem 2 alterações que ainda não foram enviadas. Se sair agora, elas se perdem.',
      ),
    ).toBeOnTheScreen();
    expect(service.signOut).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));
    expect(service.signOut).toHaveBeenCalledTimes(1);
  });

  it('como avatar mostra a inicial e o e-mail da conta', async () => {
    const service = createFakeAuthService({ getSession: () => Promise.resolve(SESSION) });
    await renderWithAuth(<SignOutButton appearance="avatar" />, {
      service,
      connectivity: createFakeConnectivity(),
    });

    const avatar = await screen.findByRole('button', { name: 'Sua conta' });
    expect(screen.getByText('S')).toBeOnTheScreen();
    await fireEvent.press(avatar);

    expect(await screen.findByText(/^Você entrou como sindica@predio\.dev\./)).toBeOnTheScreen();
  });

  it('cancelar não sai', async () => {
    const service = createFakeAuthService({ getSession: () => Promise.resolve(SESSION) });
    await renderWithAuth(<SignOutButton />, { service, connectivity: createFakeConnectivity() });

    await fireEvent.press(screen.getByRole('button', { name: 'Sair da conta' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Cancelar' }));

    expect(service.signOut).not.toHaveBeenCalled();
  });
});
