import { StyleSheet, View } from 'react-native';

import { Button } from '../../primitives/Button';
import { Icon, type IconName } from '../../primitives/Icon';
import { Text } from '../../primitives/Text';
import { useAppTheme } from '../../theme/ThemeProvider';

export interface EmptyStateProps {
  readonly icon?: IconName;
  readonly title: string;
  readonly message?: string;
  readonly action?: { readonly label: string; readonly onPress: () => void };
}

export function EmptyState({
  icon = 'empty',
  title,
  message,
  action,
}: EmptyStateProps): React.JSX.Element {
  const theme = useAppTheme();
  return (
    <View
      style={[styles.root, { gap: theme.spacing.md, padding: theme.spacing.xl }]}
      testID="empty-state"
    >
      <View
        style={[
          styles.badge,
          { backgroundColor: theme.colors.primaryContainer, borderRadius: theme.radius.pill },
        ]}
      >
        <Icon name={icon} size={32} tone="primary" />
      </View>
      <Text variant="title" align="center">
        {title}
      </Text>
      {message === undefined ? null : (
        <Text tone="muted" align="center">
          {message}
        </Text>
      )}
      {action === undefined ? null : <Button label={action.label} onPress={action.onPress} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  badge: { width: 72, height: 72, alignItems: 'center', justifyContent: 'center' },
});
