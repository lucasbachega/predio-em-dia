import { createContext, useContext } from 'react';

import type { AppServices } from '../create-app-services';

export type SignedInServices = Pick<AppServices, 'changes' | 'openUserServices'>;

export const AppServicesContext = createContext<SignedInServices | null>(null);

export function useAppServices(): SignedInServices {
  const services = useContext(AppServicesContext);
  if (services === null) throw new Error('useAppServices precisa do AppProviders');
  return services;
}
