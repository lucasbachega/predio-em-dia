import { StyleSheet } from 'react-native';
import { Button as PaperButton } from 'react-native-paper';

import { useAppTheme } from '../../theme/ThemeProvider';
import { ICONS } from '../Icon/Icon.types';

import type { ButtonProps, ButtonVariant } from './Button.types';

const MODE = {
  primary: 'contained',
  secondary: 'outlined',
  tertiary: 'text',
  danger: 'contained',
  destructive: 'text',
} as const satisfies Record<ButtonVariant, 'contained' | 'outlined' | 'text'>;

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  fullWidth = false,
  accessibilityHint,
  testID,
}: ButtonProps): React.JSX.Element {
  const theme = useAppTheme();
  const isDanger = variant === 'danger';

  return (
    <PaperButton
      mode={MODE[variant]}
      onPress={onPress}
      icon={icon === undefined ? undefined : ICONS[icon]}
      loading={loading}
      disabled={disabled || loading}
      buttonColor={isDanger ? theme.colors.danger : undefined}
      textColor={
        isDanger
          ? theme.colors.onPrimary
          : variant === 'destructive'
            ? theme.colors.danger
            : undefined
      }
      contentStyle={size === 'lg' ? styles.large : styles.medium}
      style={fullWidth ? styles.fullWidth : undefined}
      // O Paper sobrescreve accessibilityState, então o "ocupado" vai no rótulo.
      accessibilityLabel={loading ? `${label}, carregando` : label}
      accessibilityHint={accessibilityHint}
      testID={testID}
    >
      {label}
    </PaperButton>
  );
}

const styles = StyleSheet.create({
  medium: { minHeight: 44 },
  large: { minHeight: 52 },
  fullWidth: { alignSelf: 'stretch' },
});
