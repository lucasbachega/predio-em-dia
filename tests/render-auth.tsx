import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

import { bindOnlineManager, type ConnectivityMonitor } from '@/modules/connectivity';
import { AuthProvider, type AuthService } from '@/features/auth';

import { renderWithUi } from './render-ui';
import { createTestQueryClient } from './support/query-client';

export function renderWithAuth(
  element: ReactElement,
  { service, connectivity }: { service: AuthService; connectivity: ConnectivityMonitor },
): ReturnType<typeof renderWithUi> {
  bindOnlineManager(connectivity);
  const queryClient = createTestQueryClient();
  return renderWithUi(
    <QueryClientProvider client={queryClient}>
      <AuthProvider service={service}>{element}</AuthProvider>
    </QueryClientProvider>,
  );
}
