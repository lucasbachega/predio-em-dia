import { StyleSheet, View } from 'react-native';

import { Button, Icon, Text, useAppTheme } from '@/components';

import { syncErrorMessage } from '../../messages';

// Aviso de alteração que a fila desistiu de enviar, com as duas saídas possíveis.
export function SyncFailureCard({
  errorCode,
  busy,
  onRetry,
  onDiscard,
}: {
  readonly errorCode: string | null;
  readonly busy: boolean;
  readonly onRetry: () => void;
  readonly onDiscard: () => void;
}) {
  const theme = useAppTheme();
  return (
    <View
      style={{
        gap: theme.spacing.sm,
        padding: theme.spacing.lg,
        borderRadius: theme.radius.lg,
        backgroundColor: theme.colors.dangerContainer,
      }}
      testID="sync-failure"
    >
      <View style={[styles.row, { gap: theme.spacing.sm }]}>
        <Icon name="syncError" size={20} tone="danger" />
        <Text variant="bodyStrong" tone="danger">
          Esta alteração não foi enviada
        </Text>
      </View>
      <Text>{syncErrorMessage(errorCode)}</Text>
      <View style={[styles.row, { gap: theme.spacing.sm }]}>
        <Button
          label="Tentar de novo"
          icon="retry"
          variant="secondary"
          disabled={busy}
          onPress={onRetry}
        />
        <Button
          label="Descartar alteração"
          variant="tertiary"
          disabled={busy}
          onPress={onDiscard}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
});
