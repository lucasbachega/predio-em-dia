import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useController, useForm, type Control } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useIsOnline } from '@/core/ConnectivityProvider';
import { devLogger } from '@/core/logger';
import { formatCents } from '@/core/money';
import {
  Button,
  Chip,
  FormTextField,
  OfflineBanner,
  Screen,
  ScreenState,
  SegmentedControl,
  Text,
  useAppTheme,
  useFeedback,
  type ScreenStatus,
} from '@/ui';

import {
  availableDates,
  orderFormSchema,
  type OrderFormInput,
  type OrderFormValues,
  type PreferredPeriod,
  type ProfessionalId,
  type TicketForOrder,
} from '../domain';

import { formatRating, formatShortDate, PERIOD_OPTIONS } from './labels';
import { orderErrorMessage, queryErrorMessage } from './messages';
import { orderKeys, useOrderService, useProfessionals } from './OrdersProvider';

type FormControl = Control<OrderFormInput, unknown, OrderFormValues>;

function DateField({
  control,
  dates,
}: {
  readonly control: FormControl;
  readonly dates: readonly string[];
}) {
  const theme = useAppTheme();
  const { field, fieldState } = useController({ control, name: 'preferredDate' });
  return (
    <View style={{ gap: theme.spacing.xs }}>
      <Text variant="label">Data preferida</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} testID="order-dates">
        <View style={[styles.row, { gap: theme.spacing.sm }]}>
          {dates.map((date) => (
            <Chip
              key={date}
              label={formatShortDate(date)}
              selected={field.value === date}
              onPress={() => {
                field.onChange(date);
              }}
              testID={`order-date-${date}`}
            />
          ))}
        </View>
      </ScrollView>
      {fieldState.error?.message === undefined ? null : (
        <Text variant="caption" tone="danger">
          {fieldState.error.message}
        </Text>
      )}
    </View>
  );
}

function PeriodField({ control }: { readonly control: FormControl }) {
  const theme = useAppTheme();
  const { field, fieldState } = useController({ control, name: 'preferredPeriod' });
  return (
    <View style={{ gap: theme.spacing.xs }}>
      <Text variant="label">Turno</Text>
      <SegmentedControl<PreferredPeriod>
        value={field.value}
        options={PERIOD_OPTIONS}
        onChange={field.onChange}
        testID="order-period"
      />
      {fieldState.error?.message === undefined ? null : (
        <Text variant="caption" tone="danger">
          {fieldState.error.message}
        </Text>
      )}
    </View>
  );
}

export interface RequestServiceScreenProps {
  readonly ticket: TicketForOrder;
  readonly professionalId: ProfessionalId;
  readonly today?: Date;
  readonly onDone: () => void;
}

export function RequestServiceScreen({
  ticket,
  professionalId,
  today,
  onDone,
}: RequestServiceScreenProps): React.JSX.Element {
  const theme = useAppTheme();
  const online = useIsOnline();
  const feedback = useFeedback();
  const service = useOrderService();
  const queryClient = useQueryClient();
  const professionals = useProfessionals(ticket.category);
  const [dates] = useState(() => availableDates(today ?? new Date()));
  const { control, handleSubmit, formState } = useForm<OrderFormInput, unknown, OrderFormValues>({
    resolver: zodResolver(orderFormSchema),
    defaultValues: { preferredDate: '', preferredPeriod: 'morning', notes: '' },
  });

  const professional = professionals.data?.find((candidate) => candidate.id === professionalId);
  const submitting = formState.isSubmitting;

  const confirm = async (values: OrderFormValues) => {
    try {
      const result = await service.requestService({
        ticketId: ticket.id,
        professionalId,
        ...values,
      });
      if (!result.ok) {
        feedback.show({ message: orderErrorMessage(result.error), tone: 'error' });
        return;
      }
      await queryClient.invalidateQueries({ queryKey: orderKeys.active(ticket.id) });
      feedback.show({
        message: `Pedido enviado. Protocolo ${result.value.protocol}`,
        tone: 'success',
      });
      onDone();
    } catch (error) {
      devLogger.error('Falha ao pedir profissional', error);
      feedback.show({ message: orderErrorMessage('unavailable'), tone: 'error' });
    }
  };

  const status: ScreenStatus = professionals.isPending
    ? 'loading'
    : professional === undefined
      ? 'error'
      : 'ready';

  return (
    <Screen scrollable banner={<OfflineBanner visible={!online} />} testID="request-service">
      <ScreenState
        status={status}
        empty={{ title: '' }}
        error={{
          message: professionals.isError
            ? queryErrorMessage(professionals.error)
            : 'Profissional não encontrado nesta categoria.',
          onRetry: () => void professionals.refetch(),
        }}
      >
        {professional === undefined ? null : (
          <View style={{ gap: theme.spacing.lg }}>
            <View style={{ gap: theme.spacing.xs }}>
              <Text variant="title">{professional.name}</Text>
              <Text variant="caption" tone="muted">
                {`${formatRating(professional.rating, professional.reviewsCount)} · ${professional.region}`}
              </Text>
              <Text
                variant="label"
                tone="primary"
              >{`A partir de ${formatCents(professional.priceFromCents)}`}</Text>
              <Text variant="caption" tone="muted">{`Chamado: ${ticket.title}`}</Text>
            </View>

            <DateField control={control} dates={dates} />
            <PeriodField control={control} />
            <FormTextField
              control={control}
              name="notes"
              label="Observação (opcional)"
              placeholder="Ex.: a portaria libera a partir das 8h"
              multiline
              maxLength={300}
              disabled={submitting}
              testID="order-notes"
            />

            <Text variant="caption" tone="muted">
              Simulação: nenhum profissional real é avisado e não há pagamento.
            </Text>
            <Button
              label="Confirmar pedido"
              icon="check"
              size="lg"
              fullWidth
              loading={submitting}
              disabled={submitting || !online}
              accessibilityHint={online ? undefined : 'Precisa de internet para fazer o pedido'}
              onPress={() => void handleSubmit(confirm)()}
              testID="order-confirm"
            />
          </View>
        )}
      </ScreenState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
});
