import { Searchbar } from 'react-native-paper';

import { useAppTheme } from '../theme/ThemeProvider';

export interface SearchFieldProps {
  readonly value: string;
  readonly onChangeText: (value: string) => void;
  readonly placeholder: string;
  readonly loading?: boolean;
  readonly testID?: string;
}

export function SearchField({
  value,
  onChangeText,
  placeholder,
  loading = false,
  testID,
}: SearchFieldProps): React.JSX.Element {
  const theme = useAppTheme();
  return (
    <Searchbar
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      accessibilityLabel={placeholder}
      loading={loading}
      style={{ backgroundColor: theme.colors.surface }}
      testID={testID}
    />
  );
}
