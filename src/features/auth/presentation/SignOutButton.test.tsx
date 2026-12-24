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
        '2 alterações ainda não foram enviadas. Se sair agora, elas serão apagadas deste aparelho.',
      ),
    ).toBeOnTheScreen();
    expect(service.signOut).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));
    expect(service.signOut).toHaveBeenCalledTimes(1);
  });

  it('cancelar não sai', async () => {
    const service = createFakeAuthService({ getSession: () => Promise.resolve(SESSION) });
    await renderWithAuth(<SignOutButton />, { service, connectivity: createFakeConnectivity() });

    await fireEvent.press(screen.getByRole('button', { name: 'Sair da conta' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Cancelar' }));

    expect(service.signOut).not.toHaveBeenCalled();
  });
});
