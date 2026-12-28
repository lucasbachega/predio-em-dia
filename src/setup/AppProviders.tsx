import { QueryClientProvider } from '@tanstack/react-query';
import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';

import { ErrorState, FeedbackProvider, Screen, ThemeProvider } from '@/components';
import { AuthProvider } from '@/features/auth';
import { devLogger } from '@/lib/logger';

import { createAppServices, type AppServices } from './app-services';

// Só o SignedInGate usa: é por aqui que ele abre a sessão do usuário que entrou.
const AppServicesContext = createContext<AppServices | null>(null);

export function useAppServices(): AppServices {
  const services = use(AppServicesContext);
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

// Última rede de proteção: um erro inesperado ao desenhar uma tela mostra esta saída
// em vez de travar o app. Traz os próprios providers porque substitui o layout inteiro.
export function AppErrorBoundary({ error, retry }: ErrorBoundaryProps): React.JSX.Element {
  useEffect(() => {
    devLogger.error('Erro inesperado na tela', error);
    void SplashScreen.hideAsync();
  }, [error]);

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <ThemeProvider>
        <Screen>
          <ErrorState
            title="Algo deu errado"
            message="Tente de novo. Se continuar, feche e abra o app."
            onRetry={() => void retry()}
          />
        </Screen>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
