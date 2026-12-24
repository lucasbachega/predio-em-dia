import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { devLogger } from '@/core/logger';
import { useSession } from '@/features/auth';
import { TicketsProvider } from '@/features/tickets';
import { ErrorState, Screen, ScreenState } from '@/ui';

import { useAppServices } from './AppServicesContext';

// Abre o banco local do usuário (migrações e troca de dono) antes de qualquer tela ler dados.
export function SignedInGate({ children }: { readonly children: ReactNode }): React.JSX.Element {
  const { changes, openUserServices } = useAppServices();
  const { userId } = useSession();
  const query = useQuery({
    queryKey: ['user-services', userId],
    queryFn: async () => {
      try {
        return await openUserServices(userId);
      } catch (error) {
        devLogger.error('Falha ao abrir os dados locais', error);
        throw error;
      }
    },
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    networkMode: 'always',
  });

  if (query.data !== undefined) {
    return (
      <TicketsProvider service={query.data.tickets} changes={changes}>
        {children}
      </TicketsProvider>
    );
  }

  return (
    <Screen>
      {query.isError ? (
        <ErrorState
          title="Não foi possível abrir os dados"
          message="Os chamados deste aparelho não puderam ser lidos."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <ScreenState status="loading" empty={{ title: '' }}>
          {null}
        </ScreenState>
      )}
    </Screen>
  );
}
