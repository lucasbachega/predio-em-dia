import type { NetworkState, NetworkStateEvent } from 'expo-network';

import { createNetworkMonitor } from '@/lib/network';

const mockNetwork: {
  listener: ((event: NetworkStateEvent) => void) | null;
  initial: Promise<NetworkState>;
} = { listener: null, initial: Promise.resolve({}) };

jest.mock('expo-network', () => ({
  addNetworkStateListener: (listener: (event: NetworkStateEvent) => void) => {
    mockNetwork.listener = listener;
    return { remove: jest.fn() };
  },
  getNetworkStateAsync: () => mockNetwork.initial,
}));

const emit = (state: NetworkState) => {
  mockNetwork.listener?.(state);
};

describe('createNetworkMonitor', () => {
  it('começa pelo estado atual do aparelho e avisa só quando muda', async () => {
    mockNetwork.initial = Promise.resolve({ isConnected: false, isInternetReachable: false });
    const monitor = createNetworkMonitor();
    const listener = jest.fn();
    monitor.subscribe(listener);
    await mockNetwork.initial;

    expect(monitor.isOnline()).toBe(false);
    emit({ isConnected: true, isInternetReachable: true });
    emit({ isConnected: true, isInternetReachable: true });

    expect(monitor.isOnline()).toBe(true);
    expect(listener.mock.calls).toEqual([[false], [true]]);
  });

  it('conectado com alcance ainda desconhecido conta como online', () => {
    const monitor = createNetworkMonitor();
    emit({ isConnected: false });
    emit({ isConnected: true });

    expect(monitor.isOnline()).toBe(true);
  });
});
