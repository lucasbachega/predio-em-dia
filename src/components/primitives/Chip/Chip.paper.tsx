import { Chip as PaperChip } from 'react-native-paper';

import { ICONS } from '../Icon/Icon.types';

import type { ChipProps } from './Chip.types';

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
