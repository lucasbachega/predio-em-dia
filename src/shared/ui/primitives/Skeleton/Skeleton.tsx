import { useEffect, useState } from 'react';
import { Animated } from 'react-native';

import { useAppTheme } from '../../theme/ThemeProvider';

import type { SkeletonProps } from './Skeleton.types';
import { useReduceMotion } from './useReduceMotion';

// Implementação própria: o Paper não tem skeleton. Fica oculto para leitores de tela;
// quem anuncia "carregando" é o ScreenState.
export function Skeleton({
  width = '100%',
  height = 16,
  rounded = false,
}: SkeletonProps): React.JSX.Element {
  const theme = useAppTheme();
  const reduceMotion = useReduceMotion();
  const [opacity] = useState(() => new Animated.Value(0.5));

  useEffect(() => {
    if (reduceMotion) return undefined;
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 600, useNativeDriver: true }),
      ]),
    );
    pulse.start();
    return () => {
      pulse.stop();
    };
  }, [opacity, reduceMotion]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="skeleton"
      style={{
        width,
        height,
        opacity,
        borderRadius: rounded ? theme.radius.pill : theme.radius.sm,
        backgroundColor: theme.colors.border,
      }}
    />
  );
}
