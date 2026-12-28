import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Card as PaperCard } from 'react-native-paper';

import { useAppTheme } from '../theme/ThemeProvider';

export interface CardProps {
  readonly children: ReactNode;
  readonly onPress?: () => void;
  readonly accessibilityLabel?: string;
  readonly testID?: string;
}

// O Paper aplica o rótulo no contêiner externo, não no elemento tocável; por isso o toque
// fica num Pressable nosso, que recebe papel e rótulo de acessibilidade.
export function Card({
  children,
  onPress,
  accessibilityLabel,
  testID,
}: CardProps): React.JSX.Element {
  const theme = useAppTheme();
  const card = (
    <PaperCard
      mode="contained"
      style={[
        theme.elevation.card,
        { backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg },
      ]}
      testID={onPress ? undefined : testID}
    >
      <PaperCard.Content style={[styles.content, { gap: theme.spacing.sm }]}>
        {children}
      </PaperCard.Content>
    </PaperCard>
  );

  if (!onPress) return card;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => (pressed ? styles.pressed : undefined)}
      testID={testID}
    >
      {card}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: 14 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
});
