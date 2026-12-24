import { StyleSheet, View } from 'react-native';

import { Icon, type IconName, type IconTone } from '../primitives/Icon';
import { Text } from '../primitives/Text';
import { useAppTheme } from '../theme/ThemeProvider';

export type SyncStatus = 'synced' | 'pending' | 'syncing' | 'failed';

const PRESENTATION: Record<
  Exclude<SyncStatus, 'synced'>,
  { icon: IconName; tone: IconTone; label: string }
> = {
  pending: { icon: 'pending', tone: 'muted', label: 'Pendente' },
  syncing: { icon: 'sync', tone: 'primary', label: 'Enviando' },
  failed: { icon: 'syncError', tone: 'danger', label: 'Falhou ao enviar' },
};

export function SyncStatusBadge({
  status,
}: {
  readonly status: SyncStatus;
}): React.JSX.Element | null {
  const theme = useAppTheme();
  if (status === 'synced') return null;

  const { icon, tone, label } = PRESENTATION[status];
  return (
    <View
      style={[styles.root, { gap: theme.spacing.xs }]}
      accessible
      accessibilityLabel={`Sincronização: ${label}`}
      testID={`sync-${status}`}
    >
      <Icon name={icon} size={14} tone={tone} />
      <Text variant="caption" tone={tone}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center' },
});
