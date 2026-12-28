export interface ConnectivityMonitor {
  readonly isOnline: () => boolean;
  readonly subscribe: (listener: (online: boolean) => void) => () => void;
}
