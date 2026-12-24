import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';

import type { ConnectivityMonitor } from '@/core/connectivity';

// "Alcançável desconhecido" (null) conta como online: o sync tenta e a política de retry decide.
export function isOnlineState(
  state: Pick<NetInfoState, 'isConnected' | 'isInternetReachable'>,
): boolean {
  return state.isConnected === true && state.isInternetReachable !== false;
}

export function createNetInfoConnectivity(): ConnectivityMonitor {
  let online = true;
  const listeners = new Set<(online: boolean) => void>();

  NetInfo.addEventListener((state) => {
    const next = isOnlineState(state);
    if (next === online) return;
    online = next;
    listeners.forEach((listener) => {
      listener(online);
    });
  });

  return {
    isOnline: () => online,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
