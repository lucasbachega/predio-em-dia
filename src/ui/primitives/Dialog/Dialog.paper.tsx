import { Dialog as PaperDialog, Portal } from 'react-native-paper';

import { Button } from '../Button';

import type { DialogProps } from './Dialog.types';

export function Dialog({
  visible,
  title,
  children,
  actions,
  onDismiss,
  dismissable = true,
  testID,
}: DialogProps): React.JSX.Element {
  return (
    <Portal>
      <PaperDialog
        visible={visible}
        onDismiss={onDismiss}
        dismissable={dismissable}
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
    </Portal>
  );
}
