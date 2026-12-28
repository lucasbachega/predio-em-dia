import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useController, useForm, type Control } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';

import { TICKET_NOT_FOUND, useTicket, type Ticket, type TicketId } from '@/features/tickets';
import { useIsOnline } from '@/lib/network';
import { formatCents } from '@/utils/money';
import {
  Button,
  Chip,
  FormTextField,
  OfflineBanner,
  Screen,
  ScreenState,
  Section,
  SegmentedControl,
  Text,
  useAppTheme,
  screenStatus,
} from '@/components';

import {
  availableDates,
  orderFormSchema,
  type OrderFormInput,
  type OrderFormValues,
  type PreferredPeriod,
  type ProfessionalId,
} from '../model/order';
import { formatRating, formatShortDate, PERIOD_OPTIONS } from '../labels';
import { orderErrorMessage } from '../messages';
import { useRequestService } from '../hooks/mutations';
import { useProfessionals } from '../hooks/queries';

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
  readonly ticketId: TicketId;
  readonly professionalId: ProfessionalId;
  readonly today?: Date;
  readonly onDone: () => void;
}

export function RequestServiceScreen({
  ticketId,
  ...props
}: RequestServiceScreenProps): React.JSX.Element {
  const ticket = useTicket(ticketId);
  if (!ticket.data) {
    return (
      <Screen>
        <ScreenState status={ticket.isPending ? 'loading' : 'error'} error={TICKET_NOT_FOUND}>
          {null}
        </ScreenState>
      </Screen>
    );
  }
  return <RequestForm ticket={ticket.data.ticket} {...props} />;
}

function RequestForm({
  ticket,
  professionalId,
  today,
  onDone,
}: Omit<RequestServiceScreenProps, 'ticketId'> & { readonly ticket: Ticket }) {
  const theme = useAppTheme();
  const online = useIsOnline();
  const request = useRequestService(ticket.id);
  const professionals = useProfessionals(ticket.category);
  const [dates] = useState(() => availableDates(today ?? new Date()));
  const { control, handleSubmit, formState } = useForm<OrderFormInput, unknown, OrderFormValues>({
    resolver: zodResolver(orderFormSchema),
    defaultValues: { preferredDate: '', preferredPeriod: 'morning', notes: '' },
  });

  const professional = professionals.data?.find((candidate) => candidate.id === professionalId);
  const submitting = formState.isSubmitting;

  // O erro já vira aviso no hook; aqui só segue em frente quando deu certo.
  const confirm = (values: OrderFormValues) =>
    request
      .mutateAsync({ ticketId: ticket.id, professionalId, ...values })
      .then(onDone, () => undefined);

  // Profissional fora da lista da categoria conta como erro da tela.
  const status = screenStatus({
    isPending: professionals.isPending,
    isError: professional === undefined,
  });

  return (
    <Screen scrollable banner={<OfflineBanner visible={!online} />} testID="request-service">
      <ScreenState
        status={status}
        error={{
          message: professionals.isError
            ? orderErrorMessage(professionals.error)
            : 'Profissional não encontrado nesta categoria.',
          onRetry: () => void professionals.refetch(),
        }}
      >
        {professional === undefined ? null : (
          <View style={{ gap: theme.spacing.lg }}>
            <Section>
              <Text variant="title">{professional.name}</Text>
              <Text variant="caption" tone="muted">
                {`${formatRating(professional.rating, professional.reviewsCount)} · ${professional.region}`}
              </Text>
              <Text
                variant="label"
                tone="primary"
              >{`A partir de ${formatCents(professional.priceFromCents)}`}</Text>
              <Text variant="caption" tone="muted">{`Chamado: ${ticket.title}`}</Text>
            </Section>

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

            <Text variant="caption" tone="muted" align="center">
              Demonstração: nenhum profissional é avisado e nada é cobrado.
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
