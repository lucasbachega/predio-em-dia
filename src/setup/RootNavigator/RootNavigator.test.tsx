import { Stack } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { createFakeAuthService, SESSION } from '@tests/fakes/auth-service';
import { AuthProvider, type AuthService } from '@/features/auth';
import { Text, ThemeProvider } from '@/components';

import { RootNavigator } from './RootNavigator';

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function routes(service: AuthService) {
  return {
    _layout: () => (
      <SafeAreaProvider initialMetrics={METRICS}>
        <ThemeProvider>
          <AuthProvider service={service}>
            <RootNavigator />
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    ),
    login: () => <Text>Tela de login</Text>,
    '(app)/_layout': () => <Stack />,
    '(app)/index': () => <Text>Lista de chamados</Text>,
  };
}

describe('RootNavigator (rotas protegidas)', () => {
  it('sem sessão, "/" leva ao login', async () => {
    await renderRouter(routes(createFakeAuthService()), { initialUrl: '/' });
    expect(await screen.findByText('Tela de login')).toBeOnTheScreen();
    expect(screen.queryByText('Lista de chamados')).toBeNull();
  });

  it('com sessão, "/login" leva aos chamados', async () => {
    const service = createFakeAuthService({ getSession: () => Promise.resolve(SESSION) });
    await renderRouter(routes(service), { initialUrl: '/login' });
    expect(await screen.findByText('Lista de chamados')).toBeOnTheScreen();
    expect(screen.queryByText('Tela de login')).toBeNull();
  });

  it('ao perder a sessão volta para o login', async () => {
    const service = createFakeAuthService({ getSession: () => Promise.resolve(SESSION) });
    await renderRouter(routes(service), { initialUrl: '/' });
    await screen.findByText('Lista de chamados');

    service.emit(null);

    expect(await screen.findByText('Tela de login')).toBeOnTheScreen();
  });
});
