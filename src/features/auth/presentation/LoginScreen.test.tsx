import { fireEvent, screen } from '@testing-library/react-native';

import {
  createFakeAuthService,
  createFakeConnectivity,
} from '../../../../tests/fakes/auth-service';
import { renderWithAuth } from '../../../../tests/render-auth';

import { LoginScreen } from './LoginScreen';

async function fillAndSubmit(email: string, password: string) {
  await fireEvent.changeText(screen.getByLabelText('E-mail'), email);
  await fireEvent.changeText(screen.getByLabelText('Senha'), password);
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
}

describe('LoginScreen', () => {
  it('valida os campos antes de chamar o serviço', async () => {
    const service = createFakeAuthService();
    await renderWithAuth(<LoginScreen />, { service, connectivity: createFakeConnectivity() });

    await fillAndSubmit('sem-arroba', '');

    expect(await screen.findByText('E-mail inválido')).toBeOnTheScreen();
    expect(screen.getByText('Informe a senha')).toBeOnTheScreen();
    expect(service.signIn).not.toHaveBeenCalled();
  });

  it('envia o e-mail normalizado', async () => {
    const service = createFakeAuthService();
    await renderWithAuth(<LoginScreen />, { service, connectivity: createFakeConnectivity() });

    await fillAndSubmit('  sindica@predio.dev ', 'segredo');

    expect(service.signIn).toHaveBeenCalledWith({
      email: 'sindica@predio.dev',
      password: 'segredo',
    });
  });

  it('mostra credencial inválida como alerta', async () => {
    const service = createFakeAuthService({
      signIn: jest.fn(() =>
        Promise.resolve({ ok: false as const, error: { kind: 'invalid_credentials' as const } }),
      ),
    });
    await renderWithAuth(<LoginScreen />, { service, connectivity: createFakeConnectivity() });

    await fillAndSubmit('sindica@predio.dev', 'errada');

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.');
  });

  it('offline: avisa e desabilita o botão', async () => {
    await renderWithAuth(<LoginScreen />, {
      service: createFakeAuthService(),
      connectivity: createFakeConnectivity(false),
    });

    expect(
      screen.getByText('Sem conexão. Conecte-se para entrar pela primeira vez.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeDisabled();
  });
});
