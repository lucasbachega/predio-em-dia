import { Dialog } from '../../primitives/Dialog';
import { Text } from '../../primitives/Text';

export interface ConfirmDialogProps {
  readonly visible: boolean;
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
  readonly cancelLabel?: string;
  readonly destructive?: boolean;
  readonly loading?: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
  readonly testID?: string;
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancelar',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
  testID,
}: ConfirmDialogProps): React.JSX.Element {
  return (
    <Dialog
      visible={visible}
      title={title}
      onDismiss={onCancel}
      dismissable={!loading}
      testID={testID}
      actions={[
        { label: cancelLabel, onPress: onCancel, disabled: loading },
        {
          label: confirmLabel,
          onPress: onConfirm,
          variant: destructive ? 'danger' : 'primary',
          loading,
        },
      ]}
    >
      <Text>{message}</Text>
    </Dialog>
  );
}
