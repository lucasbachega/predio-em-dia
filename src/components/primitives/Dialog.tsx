import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { Dialog as PaperDialog, Portal } from 'react-native-paper';

import { useAppTheme } from '../theme/ThemeProvider';
import { Button, type ButtonVariant } from './Button';

export interface DialogAction {
  readonly label: string;
  readonly onPress: () => void;
  readonly variant?: ButtonVariant;
  readonly loading?: boolean;
  readonly disabled?: boolean;
}

export interface DialogProps {
  readonly visible: boolean;
  readonly title: string;
  readonly children?: ReactNode;
  readonly actions: readonly DialogAction[];
  readonly onDismiss: () => void;
  readonly dismissable?: boolean;
  readonly testID?: string;
}

export function Dialog({
  visible,
  title,
  children,
  actions,
  onDismiss,
  dismissable = true,
  testID,
}: DialogProps): React.JSX.Element {
  const theme = useAppTheme();
  return (
    <Portal>
      {/* Sobe o diálogo quando o teclado abre (ex.: custo e observação ao resolver). */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={StyleSheet.absoluteFill}
        pointerEvents="box-none"
      >
        <PaperDialog
          visible={visible}
          onDismiss={onDismiss}
          dismissable={dismissable}
          // Superfície neutra (o padrão do Material 3 tinge o fundo de lilás).
          style={{ backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg }}
          testID={testID}
        >
          <PaperDialog.Title accessibilityRole="header">{title}</PaperDialog.Title>
          {children === undefined ? null : <PaperDialog.Content>{children}</PaperDialog.Content>}
          <PaperDialog.Actions>
            {actions.map((action) => (
              <Button
                key={action.label}
                label={action.label}
                onPress={action.onPress}
                variant={action.variant ?? 'tertiary'}
                loading={action.loading}
                disabled={action.disabled}
              />
            ))}
          </PaperDialog.Actions>
        </PaperDialog>
      </KeyboardAvoidingView>
    </Portal>
  );
}
