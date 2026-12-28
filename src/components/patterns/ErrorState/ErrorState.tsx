import { StyleSheet, View } from 'react-native';

import { Button } from '../../primitives/Button';
import { Icon } from '../../primitives/Icon';
import { Text } from '../../primitives/Text';
import { useAppTheme } from '../../theme/ThemeProvider';

export interface ErrorStateProps {
  readonly title?: string;
  readonly message: string;
  readonly onRetry?: () => void;
  readonly retryLabel?: string;
}

export function ErrorState({
  title = 'Algo deu errado',
  message,
  onRetry,
  retryLabel = 'Tentar de novo',
}: ErrorStateProps): React.JSX.Element {
  const theme = useAppTheme();
  return (
    <View
      style={[styles.root, { gap: theme.spacing.md, padding: theme.spacing.xl }]}
      testID="error-state"
    >
      {/* O alerta agrupa só o texto; o botão continua focável separadamente. */}
      <View
        accessible
        accessibilityRole="alert"
        style={[styles.message, { gap: theme.spacing.sm }]}
      >
        <Icon name="alert" size={48} tone="danger" />
        <Text variant="title" align="center">
          {title}
        </Text>
        <Text tone="muted" align="center">
          {message}
        </Text>
      </View>
      {onRetry === undefined ? null : (
        <Button label={retryLabel} icon="retry" variant="secondary" onPress={onRetry} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  message: { alignItems: 'center' },
});
