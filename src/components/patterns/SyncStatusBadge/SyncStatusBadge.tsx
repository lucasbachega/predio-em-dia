import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Icon, type IconName, type IconTone } from '../../primitives/Icon';
import { toneContainer } from '../../primitives/Icon/tone';
import { useAppTheme } from '../../theme/ThemeProvider';

export type SyncStatus = 'synced' | 'pending' | 'syncing' | 'failed';

const PRESENTATION: Record<
  Exclude<SyncStatus, 'synced' | 'syncing'>,
  { icon: IconName; tone: IconTone }
> = {
  pending: { icon: 'pending', tone: 'muted' },
  failed: { icon: 'syncError', tone: 'danger' },
};

const SPOKEN: Record<Exclude<SyncStatus, 'synced'>, string> = {
  pending: 'Envio: Pendente',
  syncing: 'Envio: Enviando',
  failed: 'Envio: Não enviado',
};

const SIZE = 22;

// Só ícone: o estado de envio não precisa de texto na tela. O leitor de tela continua ouvindo o rótulo.
export function SyncStatusBadge({
  status,
}: {
  readonly status: SyncStatus;
}): React.JSX.Element | null {
  const theme = useAppTheme();
  if (status === 'synced') return null;

  const failed = status === 'failed';
  return (
    <View
      style={[
        styles.root,
        {
          borderRadius: theme.radius.pill,
          backgroundColor: failed ? toneContainer(theme.colors, 'danger') : 'transparent',
        },
      ]}
      accessible
      accessibilityLabel={SPOKEN[status]}
      testID={`sync-${status}`}
    >
      {status === 'syncing' ? (
        <ActivityIndicator size="small" color={theme.colors.primary} style={styles.spinner} />
      ) : (
        <Icon name={PRESENTATION[status].icon} size={16} tone={PRESENTATION[status].tone} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  spinner: { transform: [{ scale: 0.7 }] },
});
