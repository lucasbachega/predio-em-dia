import { useQuery } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { devLogger } from '@/modules/core/logger';
import { useSession } from '@/features/auth';
import { OrdersProvider } from '@/features/orders';
import { syncNoticeMessage, TicketsProvider } from '@/features/tickets';
import type { SyncEngine } from '@/modules/offline';
import { ErrorState, Screen, ScreenState, useFeedback } from '@/components';

import { useAppServices } from '../AppServicesContext';

// A fila roda enquanto há usuário logado: começa ao entrar, sincroniza ao voltar para o app.
function useSyncLifecycle(sync: SyncEngine | undefined): void {
  const feedback = useFeedback();

  useEffect(() => {
    if (sync === undefined) return;
    void sync.start();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync.syncNow({ pull: true });
    });
    return () => {
      subscription.remove();
      sync.stop();
    };
  }, [sync]);

  useEffect(() => {
    if (sync === undefined) return;
    return sync.onNotice((notice) => {
      const message = syncNoticeMessage(notice.code);
      if (message !== null) feedback.show({ message });
    });
  }, [sync, feedback]);
}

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
  useSyncLifecycle(query.data?.sync);

  if (query.data !== undefined) {
    return (
      <TicketsProvider service={query.data.tickets} sync={query.data.ticketSync} changes={changes}>
        <OrdersProvider service={query.data.orders}>{children}</OrdersProvider>
      </TicketsProvider>
    );
  }

  return (
    <Screen>
      {query.isError ? (
        <ErrorState
          title="Não foi possível abrir seus chamados"
          message="Tente de novo em alguns segundos."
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
