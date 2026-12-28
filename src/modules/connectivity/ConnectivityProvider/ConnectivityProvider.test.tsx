import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { createFakeConnectivity } from '@tests/fakes/auth-service';

import { ConnectivityProvider, useIsOnline } from './ConnectivityProvider';

describe('ConnectivityProvider', () => {
  it('useIsOnline acompanha as mudanças de conexão', async () => {
    const monitor = createFakeConnectivity(true);
    const wrapper = ({ children }: { readonly children: ReactNode }) => (
      <ConnectivityProvider monitor={monitor}>{children}</ConnectivityProvider>
    );
    const { result } = await renderHook(() => useIsOnline(), { wrapper });
    expect(result.current).toBe(true);

    await act(() => {
      monitor.set(false);
    });
    expect(result.current).toBe(false);
  });

  it('fora do provider avisa o erro de montagem', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(renderHook(() => useIsOnline())).rejects.toThrow(
      'useIsOnline precisa estar dentro de <ConnectivityProvider>',
    );
  });
});
