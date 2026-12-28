import { StyleSheet } from 'react-native';
import { FAB } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppTheme } from '../theme/ThemeProvider';
import { ICONS, type IconName } from './Icon';

export interface FabProps {
  readonly icon: IconName;
  readonly label: string;
  readonly onPress: () => void;
  readonly extended?: boolean;
  readonly disabled?: boolean;
  readonly testID?: string;
}

export function Fab({
  icon,
  label,
  onPress,
  extended = true,
  disabled = false,
  testID,
}: FabProps): React.JSX.Element {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();

  return (
    <FAB
      icon={ICONS[icon]}
      label={extended ? label : undefined}
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      color={theme.colors.onPrimary}
      style={[
        styles.fab,
        {
          right: theme.spacing.lg,
          bottom: theme.spacing.lg + insets.bottom,
          backgroundColor: theme.colors.primary,
          borderRadius: theme.radius.lg,
        },
        theme.elevation.raised,
      ]}
      testID={testID}
    />
  );
}

const styles = StyleSheet.create({
  fab: { position: 'absolute' },
});
