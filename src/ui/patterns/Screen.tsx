import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppTheme } from '../theme/ThemeProvider';

export interface ScreenProps {
  readonly children: ReactNode;
  readonly banner?: ReactNode;
  readonly footer?: ReactNode;
  readonly scrollable?: boolean;
  readonly padded?: boolean;
  readonly testID?: string;
}

export function Screen({
  children,
  banner,
  footer,
  scrollable = false,
  padded = true,
  testID,
}: ScreenProps): React.JSX.Element {
  const theme = useAppTheme();
  const padding = padded ? theme.spacing.lg : 0;
  const content = { padding, gap: theme.spacing.md };

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.root, { backgroundColor: theme.colors.background }]}
      testID={testID}
    >
      {banner}
      {scrollable ? (
        <ScrollView contentContainerStyle={content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.root, content]}>{children}</View>
      )}
      {footer === undefined ? null : <View style={{ padding: theme.spacing.lg }}>{footer}</View>}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
