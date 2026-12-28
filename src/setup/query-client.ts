import { focusManager, onlineManager, QueryClient } from '@tanstack/react-query';
import { AppState, type AppStateStatus } from 'react-native';

import type { ConnectivityMonitor } from '@/modules/connectivity';

// networkMode "always": os dados dos chamados são locais e os serviços já respondem "offline"
// quando a rede faz falta. Sem isso, o TanStack pausaria leituras e escritas sem internet.
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: 1, staleTime: 30_000, networkMode: 'always' },
      mutations: { networkMode: 'always' },
    },
  });
}

// No React Native o TanStack não sabe sozinho quando a rede volta nem quando o app volta à frente.
// Com isso, consultas ao servidor (catálogo, pedido ativo) se atualizam ao reconectar e ao reabrir o app.
export function connectQueryToDevice(connectivity: ConnectivityMonitor): () => void {
  onlineManager.setOnline(connectivity.isOnline());
  onlineManager.setEventListener((setOnline) => connectivity.subscribe(setOnline));

  const onAppState = (status: AppStateStatus) => {
    focusManager.setFocused(status === 'active');
  };
  const subscription = AppState.addEventListener('change', onAppState);

  return () => {
    subscription.remove();
    onlineManager.setEventListener(() => undefined);
  };
}
