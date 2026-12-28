import { Pressable, StyleSheet } from 'react-native';

import { useAppTheme } from '../../theme/ThemeProvider';
import { Icon, type IconName, type IconTone } from '../Icon';

export interface IconButtonProps {
  readonly icon: IconName;
  // Obrigatório: sem texto na tela, o rótulo é o que o leitor de tela anuncia.
  readonly label: string;
  readonly onPress: () => void;
  readonly tone?: IconTone;
  readonly disabled?: boolean;
  readonly testID?: string;
}

const SIZE = 40;

export function IconButton({
  icon,
  label,
  onPress,
  tone = 'primary',
  disabled = false,
  testID,
}: IconButtonProps): React.JSX.Element {
  const theme = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.root,
        {
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.primaryContainer,
          opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
        },
      ]}
      testID={testID}
    >
      <Icon name={icon} size={20} tone={tone} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
});
