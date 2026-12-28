import type { ReactNode } from 'react';
import { Text as PaperText } from 'react-native-paper';

import { useAppTheme } from '../theme/ThemeProvider';
import { toneColor, type IconTone } from './Icon';

export type TextVariant =
  'display' | 'headline' | 'title' | 'body' | 'bodyStrong' | 'caption' | 'label';

export interface TextProps {
  readonly children: ReactNode;
  readonly variant?: TextVariant;
  readonly tone?: IconTone | 'onPrimary';
  readonly align?: 'left' | 'center' | 'right';
  readonly numberOfLines?: number;
  // Permite copiar o texto (ex.: protocolo do pedido).
  readonly selectable?: boolean;
  readonly testID?: string;
}

const PAPER_VARIANT = {
  display: 'headlineMedium',
  headline: 'headlineSmall',
  title: 'titleMedium',
  body: 'bodyMedium',
  bodyStrong: 'bodyMedium',
  caption: 'bodySmall',
  label: 'labelLarge',
} as const satisfies Record<TextVariant, string>;

const SIZE = {
  display: 'display',
  headline: 'headline',
  title: 'title',
  body: 'body',
  bodyStrong: 'body',
  caption: 'caption',
  label: 'label',
} as const satisfies Record<TextVariant, string>;

const WEIGHT: Partial<Record<TextVariant, 'medium' | 'semibold' | 'bold'>> = {
  display: 'bold',
  headline: 'bold',
  title: 'semibold',
  bodyStrong: 'semibold',
  label: 'medium',
};

export function Text({
  children,
  variant = 'body',
  tone = 'default',
  align = 'left',
  numberOfLines,
  selectable,
  testID,
}: TextProps): React.JSX.Element {
  const theme = useAppTheme();
  const color = tone === 'onPrimary' ? theme.colors.onPrimary : toneColor(theme.colors, tone);
  const isHeading = variant === 'display' || variant === 'headline' || variant === 'title';

  return (
    <PaperText
      variant={PAPER_VARIANT[variant]}
      style={{
        color,
        textAlign: align,
        fontSize: theme.typography.size[SIZE[variant]],
        lineHeight: theme.typography.lineHeight[SIZE[variant]],
        fontWeight:
          WEIGHT[variant] === undefined ? undefined : theme.typography.weight[WEIGHT[variant]],
      }}
      numberOfLines={numberOfLines}
      selectable={selectable}
      accessibilityRole={isHeading ? 'header' : undefined}
      testID={testID}
    >
      {children}
    </PaperText>
  );
}
