import { Searchbar } from 'react-native-paper';

import { useAppTheme } from '../../theme/ThemeProvider';

import type { SearchFieldProps } from './SearchField.types';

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
