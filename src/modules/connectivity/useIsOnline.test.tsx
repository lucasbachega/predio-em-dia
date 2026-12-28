import { act, renderHook } from '@testing-library/react-native';

import { createFakeConnectivity } from '@tests/fakes/auth-service';

import { bindOnlineManager } from './query-binding';
import { useIsOnline } from './useIsOnline';

describe('useIsOnline', () => {
  it('acompanha a conexão do aparelho pelo onlineManager', async () => {
    const connectivity = createFakeConnectivity(true);
    bindOnlineManager(connectivity);
    const { result } = await renderHook(() => useIsOnline());
    expect(result.current).toBe(true);

    await act(() => {
      connectivity.set(false);
    });
    expect(result.current).toBe(false);

    await act(() => {
      connectivity.set(true);
    });
    expect(result.current).toBe(true);
  });

  it('começa com o estado atual do aparelho', async () => {
    bindOnlineManager(createFakeConnectivity(false));
    const { result } = await renderHook(() => useIsOnline());
    expect(result.current).toBe(false);
  });
});
