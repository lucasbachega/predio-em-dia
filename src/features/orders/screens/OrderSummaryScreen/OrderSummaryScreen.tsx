import { useState } from 'react';
import { View } from 'react-native';

import { useIsOnline } from '@/modules/connectivity';
import { formatDateTime } from '@/modules/core/date';
import { formatCents } from '@/modules/core/money';
import {
  Button,
  ConfirmDialog,
  Icon,
  InfoRow,
  Section,
  OfflineBanner,
  Screen,
  ScreenState,
  Tag,
  Text,
  useAppTheme,
  useFeedback,
  type ScreenStatus,
} from '@/components';

import type { OrderSummary, TicketForOrder } from '../../model';

import { formatLongDate, formatRating, PERIOD_LABEL } from '../../labels';
import { queryErrorMessage } from '../../messages';
import { useCancelOrder } from '../../hooks/mutations';
import { useActiveOrder } from '../../hooks/queries';

function Summary({ order }: { readonly order: OrderSummary }) {
  const theme = useAppTheme();
  return (
    <View style={{ gap: theme.spacing.lg }}>
      <View
        style={{
          gap: theme.spacing.xs,
          padding: theme.spacing.lg,
          borderRadius: theme.radius.lg,
          backgroundColor: theme.colors.primaryContainer,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
          <Icon name="check" size={20} tone="primary" />
          <Text variant="bodyStrong" tone="primary">
            Pedido feito
          </Text>
        </View>
        <Text variant="caption" tone="muted">
          Protocolo
        </Text>
        <Text variant="headline" selectable testID="order-protocol">
          {order.protocol}
        </Text>
        <View style={{ flexDirection: 'row', marginTop: theme.spacing.xs }}>
          <Tag
            label="Solicitado"
            tone="primary"
            accessibilityLabel="Status do pedido: solicitado"
          />
        </View>
      </View>
      <Section title="Pedido">
        <InfoRow
          icon={<Icon name="professional" size={20} tone="muted" />}
          label="Profissional"
          value={`${order.professional.name} · ${formatRating(order.professional.rating)} · ${order.professional.region}`}
        />
        <InfoRow
          icon={<Icon name="calendar" size={20} tone="muted" />}
          label="Data e turno preferidos"
          value={`${formatLongDate(order.preferredDate)} · ${PERIOD_LABEL[order.preferredPeriod]}`}
        />
        <InfoRow
          icon={<Icon name="receipt" size={20} tone="muted" />}
          label="Preço de referência"
          value={`A partir de ${formatCents(order.priceFromCents)}`}
        />
        {order.notes === null ? null : <InfoRow label="Observação" value={order.notes} />}
        <InfoRow label="Pedido feito em" value={formatDateTime(order.createdAt)} />
      </Section>
      <Text variant="caption" tone="muted" align="center">
        Demonstração: nenhum profissional é avisado e nada é cobrado.
      </Text>
    </View>
  );
}

export interface OrderSummaryScreenProps {
  readonly ticket: TicketForOrder;
  readonly onCancelled: () => void;
}

export function OrderSummaryScreen({
  ticket,
  onCancelled,
}: OrderSummaryScreenProps): React.JSX.Element {
  const theme = useAppTheme();
  const online = useIsOnline();
  const feedback = useFeedback();
  const order = useActiveOrder(ticket.id);
  const cancelOrder = useCancelOrder(ticket.id);
  const [confirming, setConfirming] = useState(false);
  const busy = cancelOrder.isPending;

  const cancel = (orderId: OrderSummary['id']) => {
    cancelOrder.mutate(orderId, {
      onSuccess: () => {
        setConfirming(false);
        feedback.show({ message: 'Pedido cancelado', tone: 'success' });
        onCancelled();
      },
    });
  };

  const data = order.data ?? null;
  const status: ScreenStatus = order.isPending
    ? 'loading'
    : order.isError
      ? 'error'
      : data === null
        ? 'empty'
        : 'ready';

  return (
    <Screen scrollable banner={<OfflineBanner visible={!online} />} testID="order-summary">
      <ScreenState
        status={status}
        empty={{ title: 'Nenhum pedido ativo para este chamado' }}
        error={{ message: queryErrorMessage(order.error), onRetry: () => void order.refetch() }}
      >
        {data === null ? null : (
          <View style={{ gap: theme.spacing.lg }}>
            <Summary order={data} />
            <Button
              label="Cancelar pedido"
              variant="destructive"
              disabled={busy || !online}
              accessibilityHint={online ? undefined : 'Precisa de internet para cancelar'}
              onPress={() => {
                setConfirming(true);
              }}
              testID="order-cancel"
            />
            <ConfirmDialog
              visible={confirming}
              title="Cancelar pedido?"
              message="O chamado volta para aberto e você pode chamar outro profissional."
              confirmLabel="Cancelar pedido"
              cancelLabel="Voltar"
              destructive
              loading={busy}
              testID="confirm-cancel-order"
              onConfirm={() => {
                cancel(data.id);
              }}
              onCancel={() => {
                setConfirming(false);
              }}
            />
          </View>
        )}
      </ScreenState>
    </Screen>
  );
}
