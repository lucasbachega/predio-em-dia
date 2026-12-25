import { Text as PaperText } from 'react-native-paper';

import { useAppTheme } from '../../theme/ThemeProvider';
import { toneColor } from '../Icon/tone';

import type { TextProps, TextVariant } from './Text.types';

const PAPER_VARIANT = {
  headline: 'headlineSmall',
  title: 'titleMedium',
  body: 'bodyMedium',
  bodyStrong: 'bodyMedium',
  caption: 'bodySmall',
  label: 'labelLarge',
} as const satisfies Record<TextVariant, string>;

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
  const isHeading = variant === 'headline' || variant === 'title';

  return (
    <PaperText
      variant={PAPER_VARIANT[variant]}
      style={{
        color,
        textAlign: align,
        fontWeight: variant === 'bodyStrong' ? theme.typography.weight.bold : undefined,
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
