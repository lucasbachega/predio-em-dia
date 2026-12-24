import { StyleSheet, View } from 'react-native';

import { Icon, type IconName, type IconTone } from '../primitives/Icon';
import { toneColor } from '../primitives/Icon/tone';
import { Text } from '../primitives/Text';
import { useAppTheme } from '../theme/ThemeProvider';

export interface TagProps {
  readonly label: string;
  readonly tone?: IconTone;
  readonly icon?: IconName;
  readonly accessibilityLabel?: string;
  readonly testID?: string;
}

// O texto sempre acompanha a cor: a informação não depende só dela (RNF07).
export function Tag({
  label,
  tone = 'muted',
  icon,
  accessibilityLabel,
  testID,
}: TagProps): React.JSX.Element {
  const theme = useAppTheme();
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
      style={[
        styles.root,
        {
          gap: theme.spacing.xs,
          paddingHorizontal: theme.spacing.sm,
          paddingVertical: 2,
          borderRadius: theme.radius.pill,
          borderColor: toneColor(theme.colors, tone),
        },
      ]}
    >
      {icon === undefined ? null : <Icon name={icon} size={14} tone={tone} />}
      <Text variant="caption" tone={tone}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', borderWidth: 1 },
});
