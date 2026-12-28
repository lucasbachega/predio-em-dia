import { Pressable, StyleSheet, View } from 'react-native';

import { useAppTheme } from '../theme/ThemeProvider';
import { Text } from './Text';

export interface SegmentedOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly count?: number;
}

export interface SegmentedControlProps<T extends string> {
  readonly value: T;
  readonly options: readonly SegmentedOption<T>[];
  readonly onChange: (value: T) => void;
  readonly testID?: string;
}

// Trilho com o item escolhido em relevo (padrão do iOS e do Material 3 "segmented").
// A contagem vai num selo à parte para o rótulo não ser cortado em telas estreitas.
export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  testID,
}: SegmentedControlProps<T>): React.JSX.Element {
  const theme = useAppTheme();

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.track,
        {
          backgroundColor: theme.mode === 'dark' ? theme.colors.surface : theme.colors.border,
          borderRadius: theme.radius.md,
        },
      ]}
      testID={testID}
    >
      {options.map((option) => {
        const selected = option.value === value;
        const label =
          option.count === undefined ? option.label : `${option.label} (${option.count})`;
        const showCount = option.count !== undefined && option.count > 0;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={() => {
              if (!selected) onChange(option.value);
            }}
            style={[
              styles.segment,
              { borderRadius: theme.radius.md - 3, gap: theme.spacing.xs },
              selected && {
                backgroundColor:
                  theme.mode === 'dark' ? theme.colors.surfaceMuted : theme.colors.surface,
                ...theme.elevation.card,
              },
            ]}
            hitSlop={4}
            testID={`${testID ?? 'segment'}-${option.value}`}
          >
            <Text variant="label" tone={selected ? 'default' : 'muted'} numberOfLines={1}>
              {option.label}
            </Text>
            {showCount ? (
              <View
                style={[
                  styles.count,
                  {
                    backgroundColor: selected ? theme.colors.primary : theme.colors.surfaceMuted,
                    borderRadius: theme.radius.pill,
                  },
                ]}
              >
                <Text variant="caption" tone={selected ? 'onPrimary' : 'muted'}>
                  {String(option.count)}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', padding: 3 },
  segment: {
    flex: 1,
    minHeight: 38,
    paddingHorizontal: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
