import { Pressable, StyleSheet } from 'react-native';
import { Card as PaperCard } from 'react-native-paper';

import { useAppTheme } from '../../theme/ThemeProvider';

import type { CardProps } from './Card.types';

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
      mode="outlined"
      style={{ backgroundColor: theme.colors.surface, borderRadius: theme.radius.md }}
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
  content: { paddingVertical: 12 },
  pressed: { opacity: 0.85 },
});
