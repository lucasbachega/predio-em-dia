import { focusManager, onlineManager } from '@tanstack/react-query';
import { AppState, type AppStateStatus } from 'react-native';

import { createFakeConnectivity } from '@tests/fakes/auth-service';

import { connectQueryToDevice, createQueryClient } from './query-client';

describe('createQueryClient', () => {
  it('não pausa leituras nem escritas sem internet: os serviços decidem', () => {
    const client = createQueryClient();
    expect(client.getDefaultOptions().queries?.networkMode).toBe('always');
    expect(client.getDefaultOptions().mutations?.networkMode).toBe('always');
  });
});

describe('connectQueryToDevice', () => {
  let appStateListener: ((status: AppStateStatus) => void) | undefined;
  const remove = jest.fn();

  beforeEach(() => {
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      appStateListener = listener;
      return { remove };
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('segue a conexão do aparelho', () => {
    const connectivity = createFakeConnectivity(false);
    const disconnect = connectQueryToDevice(connectivity);
    expect(onlineManager.isOnline()).toBe(false);

    connectivity.set(true);
    expect(onlineManager.isOnline()).toBe(true);

    disconnect();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('marca o app em foco só quando ele está ativo', () => {
    const disconnect = connectQueryToDevice(createFakeConnectivity(true));

    appStateListener?.('background');
    expect(focusManager.isFocused()).toBe(false);
    appStateListener?.('active');
    expect(focusManager.isFocused()).toBe(true);

    disconnect();
  });
});
