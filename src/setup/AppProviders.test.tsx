import { render, renderHook, screen } from '@testing-library/react-native';
import * as SplashScreen from 'expo-splash-screen';
import type { ReactNode } from 'react';

import { Text } from '@/components';

import {
  AppProviders,
  AppServicesContext,
  useAppServices,
  type SignedInServices,
} from './AppProviders';

// No Jest não há medida nativa da tela; sem métricas iniciais o SafeAreaProvider não desenha nada.
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<object>('react-native-safe-area-context'),
  initialWindowMetrics: {
    frame: { x: 0, y: 0, width: 390, height: 844 },
    insets: { top: 0, left: 0, right: 0, bottom: 0 },
  },
}));

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve(true)),
  hideAsync: jest.fn(() => Promise.resolve(true)),
}));

describe('AppProviders', () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
  });

  it('sem .env mostra a configuração incompleta e esconde a splash', async () => {
    process.env = {
      ...env,
      EXPO_PUBLIC_SUPABASE_URL: undefined,
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: undefined,
    };

    await render(
      <AppProviders>
        <Text>App</Text>
      </AppProviders>,
    );

    expect(await screen.findByText('Configuração incompleta')).toBeOnTheScreen();
    expect(screen.queryByText('App')).toBeNull();
    expect(SplashScreen.hideAsync).toHaveBeenCalled();
  });
});

describe('useAppServices', () => {
  it('entrega os serviços montados pelo AppProviders', async () => {
    const services: SignedInServices = { openUserSession: jest.fn() };
    const wrapper = ({ children }: { readonly children: ReactNode }) => (
      <AppServicesContext.Provider value={services}>{children}</AppServicesContext.Provider>
    );
    const { result } = await renderHook(() => useAppServices(), { wrapper });
    expect(result.current).toBe(services);
  });

  it('sem o AppProviders avisa o erro de montagem', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(renderHook(() => useAppServices())).rejects.toThrow(
      'useAppServices precisa do AppProviders',
    );
  });
});
