import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppTheme } from '../../theme/ThemeProvider';

export interface ScreenProps {
  readonly children: ReactNode;
  // Cabeçalho próprio da tela (sem o cabeçalho nativo): a tela passa a cuidar da área segura de cima.
  readonly header?: ReactNode;
  readonly banner?: ReactNode;
  readonly footer?: ReactNode;
  readonly scrollable?: boolean;
  readonly padded?: boolean;
  readonly testID?: string;
}

export function Screen({
  children,
  header,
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
      edges={
        header === undefined ? ['bottom', 'left', 'right'] : ['top', 'bottom', 'left', 'right']
      }
      style={[styles.root, { backgroundColor: theme.colors.background }]}
      testID={testID}
    >
      {banner}
      {header}
      {scrollable ? (
        // iOS: o ScrollView ganha a altura do teclado como margem e rola até o campo focado.
        // Android (edge-to-edge): a janela não encolhe sozinha, então o KeyboardAvoidingView faz isso.
        <KeyboardAvoidingView
          style={styles.root}
          behavior={Platform.OS === 'android' ? 'height' : undefined}
          enabled={Platform.OS === 'android'}
        >
          <ScrollView
            contentContainerStyle={content}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            automaticallyAdjustKeyboardInsets
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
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
