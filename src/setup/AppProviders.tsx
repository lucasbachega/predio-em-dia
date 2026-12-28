import { QueryClientProvider } from '@tanstack/react-query';
import * as SplashScreen from 'expo-splash-screen';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider } from '@/features/auth';
import { ErrorState, FeedbackProvider, Screen, ThemeProvider } from '@/components';

import { createAppServices, type AppServices } from './app-services';

// O que as telas logadas precisam da montagem do app: abrir a sessão do usuário.
export type SignedInServices = Pick<AppServices, 'openUserSession'>;

export const AppServicesContext = createContext<SignedInServices | null>(null);

export function useAppServices(): SignedInServices {
  const services = useContext(AppServicesContext);
  if (services === null) throw new Error('useAppServices precisa do AppProviders');
  return services;
}

type Boot =
  | { readonly ok: true; readonly services: AppServices }
  | { readonly ok: false; readonly message: string };

function boot(): Boot {
  try {
    return { ok: true, services: createAppServices() };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : 'Falha ao iniciar o app.',
    };
  }
}

export function AppProviders({ children }: { readonly children: ReactNode }): React.JSX.Element {
  const [state] = useState(boot);

  useEffect(() => {
    // Sem configuração, o RootNavigator não monta e não esconderia a splash: a tela de erro ficaria atrás dela.
    if (!state.ok) {
      void SplashScreen.hideAsync();
      return undefined;
    }
    return state.services.connectToDevice();
  }, [state]);

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <ThemeProvider>
        <FeedbackProvider>
          {state.ok ? (
            <AppServicesContext.Provider value={state.services}>
              <QueryClientProvider client={state.services.queryClient}>
                <AuthProvider service={state.services.auth}>{children}</AuthProvider>
              </QueryClientProvider>
            </AppServicesContext.Provider>
          ) : (
            <Screen>
              <ErrorState title="Configuração incompleta" message={state.message} />
            </Screen>
          )}
        </FeedbackProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
