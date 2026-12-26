import { StyleSheet, View } from 'react-native';

import { Icon } from '../primitives/Icon';
import { Text } from '../primitives/Text';
import { useAppTheme } from '../theme/ThemeProvider';

export interface OfflineBannerProps {
  readonly visible: boolean;
  readonly message?: string;
}

export function OfflineBanner({
  visible,
  message = 'Sem internet. Suas alterações ficam salvas e são enviadas depois.',
}: OfflineBannerProps): React.JSX.Element | null {
  const theme = useAppTheme();
  if (!visible) return null;

  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      testID="offline-banner"
      style={[
        styles.root,
        {
          gap: theme.spacing.sm,
          paddingHorizontal: theme.spacing.lg,
          paddingVertical: theme.spacing.sm,
          backgroundColor: theme.colors.warningContainer,
        },
      ]}
    >
      <Icon name="offline" size={18} tone="warning" />
      <Text variant="caption" tone="warning">
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center' },
});
