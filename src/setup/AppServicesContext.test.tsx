import { renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { createChangeBus } from '@/modules/core/change-bus';

import { AppServicesContext, useAppServices, type SignedInServices } from './AppServicesContext';

describe('AppServicesContext', () => {
  it('entrega os serviços montados pelo AppProviders', async () => {
    const services: SignedInServices = { changes: createChangeBus(), openUserServices: jest.fn() };
    const wrapper = ({ children }: { readonly children: ReactNode }) => (
      <AppServicesContext.Provider value={services}>{children}</AppServicesContext.Provider>
    );
    const { result } = await renderHook(() => useAppServices(), { wrapper });
    expect(result.current).toBe(services);
  });

  it('sem o AppProviders avisa o erro de montagem', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(renderHook(() => useAppServices())).rejects.toThrow(
      'useAppServices precisa do AppProviders',
    );
  });
});
