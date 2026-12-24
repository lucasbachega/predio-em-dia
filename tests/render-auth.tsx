import type { ReactElement } from 'react';

import type { ConnectivityMonitor } from '@/core/connectivity';
import { ConnectivityProvider } from '@/core/ConnectivityProvider';
import { AuthProvider, type AuthService } from '@/features/auth';

import { renderWithUi } from './render-ui';

export function renderWithAuth(
  element: ReactElement,
  { service, connectivity }: { service: AuthService; connectivity: ConnectivityMonitor },
): ReturnType<typeof renderWithUi> {
  return renderWithUi(
    <ConnectivityProvider monitor={connectivity}>
      <AuthProvider service={service}>{element}</AuthProvider>
    </ConnectivityProvider>,
  );
}
