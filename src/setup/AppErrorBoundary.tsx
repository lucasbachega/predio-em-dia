import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';

import { ErrorState, Screen, ThemeProvider } from '@/components';
import { devLogger } from '@/modules/core/logger';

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
