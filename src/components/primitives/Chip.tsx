import { Chip as PaperChip } from 'react-native-paper';

import { ICONS, type IconName } from './Icon';

export interface ChipProps {
  readonly label: string;
  readonly selected?: boolean;
  readonly onPress?: () => void;
  readonly icon?: IconName;
  readonly testID?: string;
}

export function Chip({
  label,
  selected = false,
  onPress,
  icon,
  testID,
}: ChipProps): React.JSX.Element {
  return (
    <PaperChip
      mode={selected ? 'flat' : 'outlined'}
      selected={selected}
      showSelectedCheck={false}
      onPress={onPress}
      icon={icon === undefined ? undefined : ICONS[icon]}
      accessibilityLabel={label}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={onPress ? { selected } : undefined}
      testID={testID}
    >
      {label}
    </PaperChip>
  );
}
