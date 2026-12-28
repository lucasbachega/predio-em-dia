import { focusManager, onlineManager } from '@tanstack/react-query';
import { AppState, type AppStateStatus } from 'react-native';

import type { ConnectivityMonitor } from './connectivity';

// O TanStack Query passa a ser a fonte única de "está online": as telas leem dele (useIsOnline)
// e as consultas ao servidor se refazem sozinhas quando a rede volta.
export function bindOnlineManager(connectivity: ConnectivityMonitor): void {
  onlineManager.setEventListener((setOnline) => {
    setOnline(connectivity.isOnline());
    return connectivity.subscribe(setOnline);
  });
  onlineManager.setOnline(connectivity.isOnline());
}

// No React Native o "foco" é o app voltar para a frente (AppState "active").
export function bindFocusManager(): () => void {
  const onAppState = (status: AppStateStatus) => {
    focusManager.setFocused(status === 'active');
  };
  const subscription = AppState.addEventListener('change', onAppState);
  return () => {
    subscription.remove();
  };
}
