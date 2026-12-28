import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Skeleton } from '../../primitives/Skeleton';
import { useAppTheme } from '../../theme/ThemeProvider';

import { EmptyState, type EmptyStateProps } from '../EmptyState';
import { ErrorState, type ErrorStateProps } from '../ErrorState';

export type ScreenStatus = 'loading' | 'error' | 'empty' | 'ready';

// Traduz o estado de uma consulta (TanStack Query) para o estado da tela, na mesma ordem em todas:
// carregando → erro → vazio → conteúdo.
export function screenStatus(
  query: { readonly isPending: boolean; readonly isError: boolean },
  isEmpty = false,
): ScreenStatus {
  if (query.isPending) return 'loading';
  if (query.isError) return 'error';
  return isEmpty ? 'empty' : 'ready';
}

export interface ScreenStateProps {
  readonly status: ScreenStatus;
  readonly children: ReactNode;
  // Só para telas que podem ficar vazias (listas).
  readonly empty?: EmptyStateProps;
  readonly error?: ErrorStateProps;
  readonly skeleton?: ReactNode;
}

function DefaultSkeleton(): React.JSX.Element {
  const theme = useAppTheme();
  return (
    <View style={{ gap: theme.spacing.md }}>
      {[0, 1, 2].map((key) => (
        <View key={key} style={{ gap: theme.spacing.sm }}>
          <Skeleton height={20} width="70%" />
          <Skeleton height={14} width="45%" />
        </View>
      ))}
    </View>
  );
}

export function ScreenState({
  status,
  children,
  empty,
  error,
  skeleton,
}: ScreenStateProps): React.JSX.Element {
  switch (status) {
    case 'loading':
      return (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Carregando"
          testID="screen-loading"
        >
          {skeleton ?? <DefaultSkeleton />}
        </View>
      );
    case 'error':
      return <ErrorState {...(error ?? { message: 'Não foi possível carregar.' })} />;
    case 'empty':
      return <EmptyState {...(empty ?? { title: 'Nada por aqui ainda' })} />;
    case 'ready':
      return <>{children}</>;
  }
}
