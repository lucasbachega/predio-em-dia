import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { useIsOnline } from '@/core/ConnectivityProvider';
import { formatDateTime } from '@/core/date';
import { formatCents } from '@/core/money';
import {
  Button,
  ConfirmDialog,
  OfflineBanner,
  Screen,
  ScreenState,
  Tag,
  Text,
  useAppTheme,
  useFeedback,
  type ScreenStatus,
} from '@/ui';

import type { OrderSummary, TicketForOrder } from '../domain';

import { formatLongDate, formatRating, PERIOD_LABEL } from './labels';
import { orderErrorMessage, queryErrorMessage } from './messages';
import { orderKeys, useActiveOrder, useOrderService } from './OrdersProvider';

function Field({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <View>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text>{value}</Text>
    </View>
  );
}

function Summary({ order }: { readonly order: OrderSummary }) {
  const theme = useAppTheme();
  return (
    <View style={{ gap: theme.spacing.md }}>
      <View style={{ gap: theme.spacing.xs }}>
        <Text variant="caption" tone="muted">
          Protocolo
        </Text>
        <Text variant="headline" selectable testID="order-protocol">
          {order.protocol}
        </Text>
        <Tag label="Solicitado" tone="primary" accessibilityLabel="Status do pedido: solicitado" />
      </View>
      <Field
        label="Profissional"
        value={`${order.professional.name} · ${formatRating(order.professional.rating)} · ${order.professional.region}`}
      />
      <Field
        label="Data e turno preferidos"
        value={`${formatLongDate(order.preferredDate)} · ${PERIOD_LABEL[order.preferredPeriod]}`}
      />
      <Field
        label="Preço de referência"
        value={`A partir de ${formatCents(order.priceFromCents)}`}
      />
      {order.notes === null ? null : <Field label="Observação" value={order.notes} />}
      <Field label="Pedido feito em" value={formatDateTime(order.createdAt)} />
      <Text variant="caption" tone="muted">
        Simulação: nenhum profissional real é avisado e não há pagamento.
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
  const service = useOrderService();
  const queryClient = useQueryClient();
  const order = useActiveOrder(ticket.id);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const cancel = async (orderId: OrderSummary['id']) => {
    setBusy(true);
    try {
      const result = await service.cancel(orderId);
      if (!result.ok) {
        feedback.show({ message: orderErrorMessage(result.error), tone: 'error' });
        return;
      }
      setConfirming(false);
      await queryClient.invalidateQueries({ queryKey: orderKeys.active(ticket.id) });
      feedback.show({
        message: 'Pedido cancelado. O chamado voltou para aberto.',
        tone: 'success',
      });
      onCancelled();
    } finally {
      setBusy(false);
    }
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
        empty={{
          title: 'Nenhum pedido ativo para este chamado',
          message: 'Se o pedido foi cancelado, o chamado volta para aberto.',
        }}
        error={{ message: queryErrorMessage(order.error), onRetry: () => void order.refetch() }}
      >
        {data === null ? null : (
          <View style={{ gap: theme.spacing.lg }}>
            <Summary order={data} />
            <Button
              label="Cancelar pedido"
              variant="danger"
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
              onConfirm={() => void cancel(data.id)}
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
