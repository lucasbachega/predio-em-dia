import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

import type { ConnectivityMonitor } from '@/modules/connectivity';
import { ConnectivityProvider } from '@/modules/connectivity/ConnectivityProvider';
import { AuthProvider, type AuthService } from '@/features/auth';

import { renderWithUi } from './render-ui';

export function renderWithAuth(
  element: ReactElement,
  { service, connectivity }: { service: AuthService; connectivity: ConnectivityMonitor },
): ReturnType<typeof renderWithUi> {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  return renderWithUi(
    <QueryClientProvider client={queryClient}>
      <ConnectivityProvider monitor={connectivity}>
        <AuthProvider service={service}>{element}</AuthProvider>
      </ConnectivityProvider>
    </QueryClientProvider>,
  );
}
