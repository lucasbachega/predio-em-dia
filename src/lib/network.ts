import { focusManager, onlineManager } from '@tanstack/react-query';
import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from 'expo-network';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

// Se há internet. A fila offline e os serviços que falam com o servidor recebem isto; as telas
// leem do TanStack Query (useIsOnline), que é ligado a este monitor no início do app.
export interface ConnectivityMonitor {
  readonly isOnline: () => boolean;
  readonly subscribe: (listener: (online: boolean) => void) => () => void;
}

// "Alcançável desconhecido" conta como online: a fila tenta e a política de retry decide.
export function isOnlineState(state: NetworkState): boolean {
  return state.isConnected === true && state.isInternetReachable !== false;
}

export function createNetworkMonitor(): ConnectivityMonitor {
  let online = true;
  const listeners = new Set<(online: boolean) => void>();

  const update = (state: NetworkState) => {
    const next = isOnlineState(state);
    if (next === online) return;
    online = next;
    listeners.forEach((listener) => {
      listener(online);
    });
  };

  // O listener só avisa mudanças: o estado inicial vem da consulta, se nenhum aviso chegou antes.
  let changed = false;
  addNetworkStateListener((state) => {
    changed = true;
    update(state);
  });
  getNetworkStateAsync().then(
    (state) => {
      if (!changed) update(state);
    },
    () => undefined,
  );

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

// O TanStack Query passa a ser a fonte única de "está online": as telas leem dele e as
// consultas ao servidor se refazem sozinhas quando a rede volta.
export function bindOnlineManager(connectivity: ConnectivityMonitor): void {
  onlineManager.setEventListener((setOnline) => {
    setOnline(connectivity.isOnline());
    return connectivity.subscribe(setOnline);
  });
  onlineManager.setOnline(connectivity.isOnline());
}

// No React Native o "foco" é o app voltar para a frente (AppState "active").
export function bindFocusManager(): () => void {
  const subscription = AppState.addEventListener('change', (status) => {
    focusManager.setFocused(status === 'active');
  });
  return () => {
    subscription.remove();
  };
}

const subscribeOnline = (onChange: () => void) => onlineManager.subscribe(onChange);
const readOnline = () => onlineManager.isOnline();

export function useIsOnline(): boolean {
  return useSyncExternalStore(subscribeOnline, readOnline);
}
