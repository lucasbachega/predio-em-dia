import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';

import { Icon } from '../../primitives/Icon';
import { Text } from '../../primitives/Text';
import { useAppTheme } from '../../theme/ThemeProvider';

export interface OfflineBannerProps {
  readonly visible: boolean;
  readonly message?: string;
}

const entering = FadeIn.duration(180).reduceMotion(ReduceMotion.System);
const exiting = FadeOut.duration(150).reduceMotion(ReduceMotion.System);

// Pílula curta no topo: avisa que está sem conexão sem explicar o que acontece com os dados.
export function OfflineBanner({
  visible,
  message = 'Sem internet',
}: OfflineBannerProps): React.JSX.Element | null {
  const theme = useAppTheme();
  if (!visible) return null;

  return (
    <Animated.View entering={entering} exiting={exiting} style={styles.wrap}>
      <View
        accessible
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        testID="offline-banner"
        style={[
          styles.pill,
          {
            gap: theme.spacing.xs,
            paddingHorizontal: theme.spacing.md,
            paddingVertical: theme.spacing.xs,
            marginTop: theme.spacing.sm,
            borderRadius: theme.radius.pill,
            backgroundColor: theme.colors.warningContainer,
          },
        ]}
      >
        <Icon name="offline" size={14} tone="warning" />
        <Text variant="caption" tone="warning">
          {message}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center' },
});
