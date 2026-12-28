import { zodResolver } from '@hookform/resolvers/zod';
import { useRef } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';

import { Dialog, FormTextField, useAppTheme, type TextFieldHandle } from '@/components';

import { resolutionFormSchema, type ResolutionInput, type ResolutionValues } from '../model/schema';

export interface ResolveTicketDialogProps {
  readonly visible: boolean;
  readonly onDismiss: () => void;
  readonly onConfirm: (values: ResolutionValues) => Promise<void>;
}

export function ResolveTicketDialog({
  visible,
  onDismiss,
  onConfirm,
}: ResolveTicketDialogProps): React.JSX.Element {
  const theme = useAppTheme();
  const { control, handleSubmit, formState, reset } = useForm<
    ResolutionInput,
    unknown,
    ResolutionValues
  >({
    resolver: zodResolver(resolutionFormSchema),
    defaultValues: { cost: '', note: '' },
  });
  const submitting = formState.isSubmitting;
  const noteRef = useRef<TextFieldHandle>(null);

  const close = () => {
    reset();
    onDismiss();
  };

  return (
    <Dialog
      visible={visible}
      title="Marcar como resolvido"
      onDismiss={close}
      dismissable={!submitting}
      testID="resolve-dialog"
      actions={[
        { label: 'Cancelar', variant: 'tertiary', onPress: close, disabled: submitting },
        {
          label: 'Resolver',
          onPress: () =>
            void handleSubmit(async (values) => {
              await onConfirm(values);
              reset();
            })(),
          loading: submitting,
          disabled: submitting,
        },
      ]}
    >
      <View style={{ gap: theme.spacing.md }}>
        <FormTextField
          control={control}
          name="cost"
          label="Custo (opcional)"
          placeholder="Ex.: 150,00"
          keyboard="decimal"
          helperText="Em reais"
          returnKey="next"
          onSubmitEditing={() => noteRef.current?.focus()}
          testID="resolve-cost"
        />
        <FormTextField
          control={control}
          name="note"
          ref={noteRef}
          label="Observação (opcional)"
          multiline
          maxLength={300}
          testID="resolve-note"
        />
      </View>
    </Dialog>
  );
}
