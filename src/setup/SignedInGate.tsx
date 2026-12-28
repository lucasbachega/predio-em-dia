import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { ErrorState, Screen, ScreenState, useFeedback } from '@/components';
import { useSession } from '@/features/auth';
import { syncNoticeMessage, TICKET_ENTITY, ticketKeys } from '@/features/tickets';
import { devLogger } from '@/lib/logger';
import type { SyncEngine } from '@/lib/offline';

import { useAppServices } from './AppProviders';
import { UserSessionContext } from './session-context';
import type { UserSession } from './user-session';

// Entrega a sessão às telas. Quando o banco local muda (escrita, envio ou pull), o cache dos
// chamados é invalidado e as telas releem do SQLite. Os testes de tela usam este provider direto.
export function UserSessionProvider({
  session,
  children,
}: {
  readonly session: UserSession;
  readonly children: ReactNode;
}): React.JSX.Element {
  const queryClient = useQueryClient();

  useEffect(
    () =>
      session.changes.subscribe(TICKET_ENTITY, () => {
        void queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      }),
    [session, queryClient],
  );

  return <UserSessionContext value={session}>{children}</UserSessionContext>;
}

// A fila roda enquanto há usuário logado: começa ao entrar, sincroniza ao voltar para o app e
// mostra os avisos de conflito (ex.: chamado excluído em outro celular).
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
  const { openUserSession } = useAppServices();
  const { userId } = useSession();
  const query = useQuery({
    queryKey: ['user-session', userId],
    queryFn: async () => {
      try {
        return await openUserSession(userId);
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
    return <UserSessionProvider session={query.data}>{children}</UserSessionProvider>;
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
        <ScreenState status="loading">{null}</ScreenState>
      )}
    </Screen>
  );
}
