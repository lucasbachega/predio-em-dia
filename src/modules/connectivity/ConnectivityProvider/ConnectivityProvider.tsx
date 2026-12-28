import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';

import type { ConnectivityMonitor } from '../connectivity';

const ConnectivityContext = createContext<ConnectivityMonitor | null>(null);

export function ConnectivityProvider({
  monitor,
  children,
}: {
  readonly monitor: ConnectivityMonitor;
  readonly children: ReactNode;
}): React.JSX.Element {
  return <ConnectivityContext.Provider value={monitor}>{children}</ConnectivityContext.Provider>;
}

export function useIsOnline(): boolean {
  const monitor = useContext(ConnectivityContext);
  if (!monitor) throw new Error('useIsOnline precisa estar dentro de <ConnectivityProvider>');
  return useSyncExternalStore(
    (onChange) => monitor.subscribe(onChange),
    () => monitor.isOnline(),
  );
}
