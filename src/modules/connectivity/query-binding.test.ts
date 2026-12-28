import { focusManager, onlineManager } from '@tanstack/react-query';
import { AppState, type AppStateStatus } from 'react-native';

import { createFakeConnectivity } from '@tests/fakes/auth-service';

import { bindFocusManager, bindOnlineManager } from './query-binding';

describe('bindOnlineManager e bindFocusManager', () => {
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
    bindOnlineManager(connectivity);
    expect(onlineManager.isOnline()).toBe(false);

    connectivity.set(true);
    expect(onlineManager.isOnline()).toBe(true);
  });

  it('marca o app em foco só quando ele está ativo', () => {
    const unbind = bindFocusManager();

    appStateListener?.('background');
    expect(focusManager.isFocused()).toBe(false);
    appStateListener?.('active');
    expect(focusManager.isFocused()).toBe(true);

    unbind();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
