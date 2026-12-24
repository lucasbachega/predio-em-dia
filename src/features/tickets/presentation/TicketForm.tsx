import { zodResolver } from '@hookform/resolvers/zod';
import { useController, useForm, type Control } from 'react-hook-form';
import { View } from 'react-native';

import { Button, FormSelectField, FormTextField, SegmentedControl, Text, useAppTheme } from '@/ui';

import {
  ticketFormSchema,
  type TicketFormInput,
  type TicketFormValues,
  type TicketUrgency,
} from '../domain';

import { CATEGORY_OPTIONS, URGENCY_OPTIONS } from './labels';

function UrgencyField({
  control,
}: {
  readonly control: Control<TicketFormInput, unknown, TicketFormValues>;
}) {
  const theme = useAppTheme();
  const { field } = useController({ control, name: 'urgency' });
  return (
    <View style={{ gap: theme.spacing.xs }}>
      <Text variant="label">Urgência</Text>
      <SegmentedControl<TicketUrgency>
        value={field.value}
        options={URGENCY_OPTIONS}
        onChange={field.onChange}
        testID="ticket-urgency"
      />
    </View>
  );
}

export interface TicketFormProps {
  readonly defaultValues: Partial<TicketFormInput>;
  readonly submitLabel: string;
  readonly onSubmit: (values: TicketFormValues) => Promise<void>;
}

export function TicketForm({
  defaultValues,
  submitLabel,
  onSubmit,
}: TicketFormProps): React.JSX.Element {
  const theme = useAppTheme();
  const { control, handleSubmit, formState } = useForm<TicketFormInput, unknown, TicketFormValues>({
    resolver: zodResolver(ticketFormSchema),
    defaultValues: {
      title: '',
      description: '',
      location: '',
      urgency: 'medium',
      ...defaultValues,
    },
  });
  const submitting = formState.isSubmitting;

  return (
    <View style={{ gap: theme.spacing.md }}>
      <FormTextField
        control={control}
        name="title"
        label="Título"
        maxLength={80}
        disabled={submitting}
        testID="ticket-title"
      />
      <FormTextField
        control={control}
        name="location"
        label="Local"
        placeholder="Ex.: Garagem, vaga 12"
        maxLength={60}
        disabled={submitting}
        testID="ticket-location"
      />
      <FormSelectField
        control={control}
        name="category"
        label="Categoria"
        options={CATEGORY_OPTIONS}
        disabled={submitting}
        testID="ticket-category"
      />
      <UrgencyField control={control} />
      <FormTextField
        control={control}
        name="description"
        label="Descrição (opcional)"
        multiline
        maxLength={500}
        disabled={submitting}
        testID="ticket-description"
      />
      <Button
        label={submitLabel}
        icon="check"
        size="lg"
        fullWidth
        loading={submitting}
        disabled={submitting}
        onPress={() => void handleSubmit(onSubmit)()}
        testID="ticket-submit"
      />
    </View>
  );
}
