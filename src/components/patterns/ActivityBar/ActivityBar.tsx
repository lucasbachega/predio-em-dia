import { useEffect, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useReduceMotion } from '../../primitives/Skeleton/useReduceMotion';
import { useAppTheme } from '../../theme/ThemeProvider';

const HEIGHT = 2;
const SEGMENT = 0.35;

// Barra fina e indeterminada na borda do cabeçalho: mostra que há trabalho em segundo plano
// sem texto e sem empurrar o conteúdo (ocupa sempre a mesma altura).
export function ActivityBar({
  active,
  accessibilityLabel,
  testID,
}: {
  readonly active: boolean;
  readonly accessibilityLabel: string;
  readonly testID?: string;
}): React.JSX.Element {
  const theme = useAppTheme();
  const reduceMotion = useReduceMotion();
  const [width, setWidth] = useState(0);
  const progress = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    opacity.value = withTiming(active ? 1 : 0, { duration: theme.motion.normal });
    if (active && !reduceMotion) {
      progress.value = 0;
      progress.value = withRepeat(
        withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.cubic) }),
        -1,
        false,
      );
    } else {
      cancelAnimation(progress);
    }
  }, [active, reduceMotion, opacity, progress, theme.motion.normal]);

  const track = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const segment = useAnimatedStyle(() => ({
    transform: [{ translateX: (progress.value * (1 + SEGMENT) - SEGMENT) * width }],
  }));

  return (
    <View
      onLayout={(event: LayoutChangeEvent) => {
        setWidth(event.nativeEvent.layout.width);
      }}
      style={styles.root}
      accessible={active}
      accessibilityRole="progressbar"
      accessibilityLabel={active ? accessibilityLabel : undefined}
      accessibilityState={{ busy: active }}
      importantForAccessibility={active ? 'yes' : 'no-hide-descendants'}
      testID={testID}
    >
      <Animated.View
        style={[styles.fill, { backgroundColor: theme.colors.primaryContainer }, track]}
      >
        <Animated.View
          style={[
            styles.segment,
            { width: width * SEGMENT, backgroundColor: theme.colors.primary },
            reduceMotion ? { width } : segment,
          ]}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { height: HEIGHT, overflow: 'hidden' },
  fill: { flex: 1 },
  segment: { height: HEIGHT, borderRadius: HEIGHT },
});
