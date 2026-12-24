import { View } from 'react-native';
import { SegmentedButtons } from 'react-native-paper';

import type { SegmentedControlProps } from './SegmentedControl.types';

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  testID,
}: SegmentedControlProps<T>): React.JSX.Element {
  return (
    <View testID={testID}>
      <SegmentedButtons<T>
        value={value}
        onValueChange={onChange}
        density="small"
        buttons={options.map((option) => {
          const label =
            option.count === undefined ? option.label : `${option.label} (${option.count})`;
          return {
            value: option.value,
            label,
            accessibilityLabel: label,
            showSelectedCheck: false,
            testID: `${testID ?? 'segment'}-${option.value}`,
          };
        })}
      />
    </View>
  );
}
