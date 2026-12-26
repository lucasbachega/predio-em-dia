import { StyleSheet, View } from 'react-native';

import type { SyncStatus } from '@/sync';
import { Icon, Text, useAppTheme, type IconName, type IconTone } from '@/ui';

import { pendingLabel } from './messages';

interface Line {
  readonly icon: IconName;
  readonly tone: IconTone;
  readonly text: string;
}

function describe({ phase, pending, failed }: SyncStatus): Line | null {
  switch (phase) {
    case 'syncing':
      return { icon: 'sync', tone: 'primary', text: 'Enviando alterações…' };
    case 'paused':
      return {
        icon: 'syncError',
        tone: 'warning',
        text: 'Sessão expirada. Entre de novo para enviar as alterações.',
      };
    case 'error':
      return {
        icon: 'syncError',
        tone: 'danger',
        text: `${pendingLabel(failed)} não ${failed === 1 ? 'foi enviada' : 'foram enviadas'}. Abra o chamado marcado para resolver.`,
      };
    case 'offline':
    case 'idle':
      if (pending === 0) return null;
      return {
        icon: 'pending',
        tone: 'muted',
        text:
          phase === 'offline'
            ? `${pendingLabel(pending)} para enviar quando a internet voltar`
            : `${pendingLabel(pending)} esperando envio`,
      };
  }
}

// Uma linha discreta com o estado da fila; some quando está tudo sincronizado.
export function SyncStatusLine({
  status,
}: {
  readonly status: SyncStatus;
}): React.JSX.Element | null {
  const theme = useAppTheme();
  const line = describe(status);
  if (line === null) return null;
  return (
    <View
      style={[styles.row, { gap: theme.spacing.xs }]}
      accessible
      accessibilityLiveRegion="polite"
      testID="sync-status"
    >
      <Icon name={line.icon} size={16} tone={line.tone} />
      <Text variant="caption" tone={line.tone}>
        {line.text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
});
