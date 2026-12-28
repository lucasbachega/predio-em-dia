import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';

import { Icon } from '../../primitives/Icon';
import { Text } from '../../primitives/Text';
import { useAppTheme } from '../../theme/ThemeProvider';

export interface OfflineBannerProps {
  readonly visible: boolean;
  readonly message?: string;
}

const entering = FadeIn.duration(200).reduceMotion(ReduceMotion.System);
const exiting = FadeOut.duration(150).reduceMotion(ReduceMotion.System);

// Tarja fina de ponta a ponta no topo da tela, só enquanto o celular está sem internet.
export function OfflineBanner({
  visible,
  message = 'Sem internet',
}: OfflineBannerProps): React.JSX.Element | null {
  const theme = useAppTheme();
  if (!visible) return null;

  return (
    <Animated.View entering={entering} exiting={exiting}>
      <View
        accessible
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        accessibilityLabel={message}
        testID="offline-banner"
        style={[
          styles.strip,
          {
            gap: theme.spacing.xs,
            paddingVertical: theme.spacing.xs,
            backgroundColor: theme.colors.text,
          },
        ]}
      >
        <Icon name="offline" size={14} tone="inverse" />
        <Text variant="caption" tone="inverse">
          {message}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
});
