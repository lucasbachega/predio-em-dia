import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ConnectivityProvider } from '@/core/ConnectivityProvider';
import { AuthProvider } from '@/features/auth';
import { ErrorState, FeedbackProvider, Screen, ThemeProvider } from '@/ui';

import { AppServicesContext } from './AppServicesContext';
import { bindAutoRefresh, createAppServices, type AppServices } from './create-app-services';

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
    if (!state.ok) return undefined;
    return bindAutoRefresh(state.services.supabase);
  }, [state]);

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <FeedbackProvider>
          {state.ok ? (
            <AppServicesContext.Provider value={state.services}>
              <QueryClientProvider client={state.services.queryClient}>
                <ConnectivityProvider monitor={state.services.connectivity}>
                  <AuthProvider service={state.services.auth}>{children}</AuthProvider>
                </ConnectivityProvider>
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
