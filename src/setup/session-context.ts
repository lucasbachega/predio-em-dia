import { createContext, use } from 'react';

import type { UserSession } from './user-session';

// O único contexto do usuário logado. Os hooks das features pegam daqui os serviços e a fila;
// os dados em si ficam no TanStack Query. Arquivo à parte (e só com import de tipo) para as
// features poderem usá-lo sem importar a montagem do app.
export const UserSessionContext = createContext<UserSession | null>(null);

export function useUserSession(): UserSession {
  const session = use(UserSessionContext);
  if (session === null) throw new Error('useUserSession precisa estar dentro do SignedInGate');
  return session;
}
