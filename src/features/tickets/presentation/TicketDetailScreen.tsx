import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useIsOnline } from '@/core/ConnectivityProvider';
import { formatDateTime } from '@/core/date';
import { devLogger } from '@/core/logger';
import { formatCents } from '@/core/money';
import {
  Button,
  ConfirmDialog,
  Icon,
  InfoRow,
  Section,
  OfflineBanner,
  Screen,
  ScreenState,
  SyncStatusBadge,
  Tag,
  Text,
  useAppTheme,
  useFeedback,
  type ScreenStatus,
} from '@/ui';

import type { TicketDetailView, TicketResult } from '../application';
import {
  canDelete,
  canRequestProfessional,
  canTransition,
  type ResolutionValues,
  type Ticket,
  type TicketId,
} from '../domain';

import { CATEGORY_LABEL, STATUS_LABEL, STATUS_TONE, URGENCY_LABEL, URGENCY_TONE } from './labels';
import { syncErrorMessage, ticketErrorMessage, UNEXPECTED_SAVE_ERROR } from './messages';
import { ResolveTicketDialog } from './ResolveTicketDialog';
import { useTicket, useTicketService, useTicketSync } from './TicketsProvider';

const UNDO_SNACKBAR_MS = 6_000;

function Details({ ticket }: { readonly ticket: Ticket }) {
  return (
    <Section title="Detalhes">
      <InfoRow
        icon={<Icon name="location" size={20} tone="muted" />}
        label="Local"
        value={ticket.location}
      />
      <InfoRow
        icon={<Icon name={ticket.category} size={20} tone="muted" />}
        label="Categoria"
        value={CATEGORY_LABEL[ticket.category]}
      />
      <InfoRow
        icon={<Icon name="calendar" size={20} tone="muted" />}
        label="Aberto em"
        value={formatDateTime(ticket.createdAt)}
      />
      {ticket.assignedProfessionalName === null ? null : (
        <InfoRow
          icon={<Icon name="professional" size={20} tone="muted" />}
          label="Profissional"
          value={ticket.assignedProfessionalName}
        />
      )}
      {ticket.description === null ? null : (
        <InfoRow label="Descrição" value={ticket.description} />
      )}
    </Section>
  );
}

function Resolution({ ticket }: { readonly ticket: Ticket }) {
  if (ticket.status !== 'resolved') return null;
  return (
    <Section title="Resolução">
      {ticket.resolvedAt === null ? null : (
        <InfoRow
          icon={<Icon name="check" size={20} tone="success" />}
          label="Resolvido em"
          value={formatDateTime(ticket.resolvedAt)}
        />
      )}
      <InfoRow
        icon={<Icon name="receipt" size={20} tone="muted" />}
        label="Custo"
        value={
          ticket.resolutionCostCents === null
            ? 'Não informado'
            : formatCents(ticket.resolutionCostCents)
        }
      />
      {ticket.resolutionNote === null ? null : (
        <InfoRow label="Observação" value={ticket.resolutionNote} />
      )}
    </Section>
  );
}

function SyncFailure({
  view,
  busy,
  onRetry,
  onDiscard,
}: {
  readonly view: TicketDetailView;
  readonly busy: boolean;
  readonly onRetry: () => void;
  readonly onDiscard: () => void;
}) {
  const theme = useAppTheme();
  return (
    <View
      style={{
        gap: theme.spacing.sm,
        padding: theme.spacing.lg,
        borderRadius: theme.radius.lg,
        backgroundColor: theme.colors.dangerContainer,
      }}
      testID="sync-failure"
    >
      <View style={[styles.row, { gap: theme.spacing.sm }]}>
        <Icon name="syncError" size={20} tone="danger" />
        <Text variant="bodyStrong" tone="danger">
          Esta alteração não foi enviada
        </Text>
      </View>
      <Text>{syncErrorMessage(view.syncError)}</Text>
      <View style={[styles.row, { gap: theme.spacing.sm }]}>
        <Button
          label="Tentar de novo"
          icon="retry"
          variant="secondary"
          disabled={busy}
          onPress={onRetry}
        />
        <Button
          label="Descartar alteração"
          variant="tertiary"
          disabled={busy}
          onPress={onDiscard}
        />
      </View>
    </View>
  );
}

export interface TicketDetailScreenProps {
  readonly id: TicketId;
  readonly onEdit: () => void;
  readonly onDeleted: () => void;
  readonly onRequestProfessional?: () => void;
  readonly onViewOrder?: () => void;
}

function ProfessionalAction({
  ticket,
  online,
  onRequestProfessional,
  onViewOrder,
}: {
  readonly ticket: Ticket;
  readonly online: boolean;
  readonly onRequestProfessional?: () => void;
  readonly onViewOrder?: () => void;
}) {
  if (ticket.status === 'in_progress' && onViewOrder !== undefined) {
    return (
      <Button
        label="Ver pedido"
        icon="professional"
        onPress={onViewOrder}
        testID="ticket-view-order"
      />
    );
  }
  if (ticket.status !== 'open' || onRequestProfessional === undefined) return null;
  const allowed = canRequestProfessional(ticket, online);
  return (
    <>
      <Button
        label="Chamar profissional"
        icon="professional"
        disabled={!allowed}
        accessibilityHint={allowed ? undefined : 'Precisa de internet para chamar um profissional'}
        onPress={onRequestProfessional}
        testID="ticket-request-professional"
      />
      {allowed ? null : (
        <Text variant="caption" tone="muted">
          Precisa de internet para chamar um profissional.
        </Text>
      )}
    </>
  );
}

export function TicketDetailScreen({
  id,
  onEdit,
  onDeleted,
  onRequestProfessional,
  onViewOrder,
}: TicketDetailScreenProps): React.JSX.Element {
  const theme = useAppTheme();
  const service = useTicketService();
  const sync = useTicketSync();
  const feedback = useFeedback();
  const online = useIsOnline();
  const query = useTicket(id);
  const [dialog, setDialog] = useState<'none' | 'resolve' | 'delete' | 'discard'>('none');
  const [busy, setBusy] = useState(false);

  // Toda ação local: grava no aparelho na hora e o resultado aparece sem esperar a rede.
  const run = async (action: () => Promise<TicketResult>, success: string): Promise<boolean> => {
    setBusy(true);
    try {
      const result = await action();
      if (!result.ok) {
        feedback.show({ message: ticketErrorMessage(result.error), tone: 'error' });
        return false;
      }
      feedback.show({ message: success, tone: 'success' });
      return true;
    } catch (error) {
      devLogger.error('Falha ao alterar chamado', error);
      feedback.show({ message: UNEXPECTED_SAVE_ERROR, tone: 'error' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const resolve = async (values: ResolutionValues) => {
    if (await run(() => service.resolve(id, values), 'Chamado resolvido')) setDialog('none');
  };

  const undo = async () => {
    const result = await service.restore(id);
    if (!result.ok) feedback.show({ message: ticketErrorMessage(result.error), tone: 'error' });
  };

  const remove = async () => {
    setBusy(true);
    try {
      const result = await service.remove(id);
      if (!result.ok) {
        feedback.show({ message: ticketErrorMessage(result.error), tone: 'error' });
        return;
      }
      setDialog('none');
      onDeleted();
      feedback.show({
        message: 'Chamado excluído',
        action: { label: 'Desfazer', onPress: () => void undo() },
        durationMs: UNDO_SNACKBAR_MS,
      });
    } catch (error) {
      devLogger.error('Falha ao excluir chamado', error);
      feedback.show({ message: UNEXPECTED_SAVE_ERROR, tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const retrySync = async () => {
    setBusy(true);
    try {
      await sync.retry(id);
    } finally {
      setBusy(false);
    }
  };

  const discard = async () => {
    setBusy(true);
    try {
      const result = await sync.discard(id);
      setDialog('none');
      if (result.ok) feedback.show({ message: 'Alteração descartada', tone: 'success' });
      else
        feedback.show({
          message:
            result.error === 'offline'
              ? 'Sem internet. Conecte-se para descartar a alteração.'
              : 'Não foi possível completar agora. Tente de novo.',
          tone: 'error',
        });
    } finally {
      setBusy(false);
    }
  };

  const view = query.data ?? null;
  const status: ScreenStatus = query.isPending ? 'loading' : view === null ? 'error' : 'ready';

  return (
    <Screen scrollable banner={<OfflineBanner visible={!online} />} testID="ticket-detail">
      <ScreenState
        status={status}
        empty={{ title: '' }}
        error={{
          title: 'Chamado não encontrado',
          message: 'Ele pode ter sido excluído.',
        }}
      >
        {view === null ? null : (
          <View style={{ gap: theme.spacing.lg }}>
            <View style={{ gap: theme.spacing.sm }}>
              <Text variant="headline">{view.ticket.title}</Text>
              <View style={[styles.row, { gap: theme.spacing.sm }]}>
                <Tag
                  label={STATUS_LABEL[view.ticket.status]}
                  tone={STATUS_TONE[view.ticket.status]}
                  accessibilityLabel={`Status: ${STATUS_LABEL[view.ticket.status]}`}
                />
                <Tag
                  label={`Urgência ${URGENCY_LABEL[view.ticket.urgency].toLowerCase()}`}
                  tone={URGENCY_TONE[view.ticket.urgency]}
                />
                <SyncStatusBadge status={view.sync} />
              </View>
            </View>

            {view.sync === 'failed' ? (
              <SyncFailure
                view={view}
                busy={busy}
                onRetry={() => void retrySync()}
                onDiscard={() => {
                  setDialog('discard');
                }}
              />
            ) : null}

            <Details ticket={view.ticket} />
            <Resolution ticket={view.ticket} />

            <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.xs }}>
              <ProfessionalAction
                ticket={view.ticket}
                online={online}
                {...(onRequestProfessional === undefined ? {} : { onRequestProfessional })}
                {...(onViewOrder === undefined ? {} : { onViewOrder })}
              />
              {canTransition(view.ticket.status, 'resolved') ? (
                <Button
                  label="Marcar como resolvido"
                  icon="check"
                  variant={view.ticket.status === 'open' ? 'secondary' : 'primary'}
                  disabled={busy}
                  onPress={() => {
                    setDialog('resolve');
                  }}
                  testID="ticket-resolve"
                />
              ) : null}
              {canTransition(view.ticket.status, 'open') ? (
                <Button
                  label="Reabrir chamado"
                  icon="retry"
                  variant="secondary"
                  disabled={busy}
                  onPress={() => void run(() => service.reopen(id), 'Chamado reaberto')}
                  testID="ticket-reopen"
                />
              ) : null}
              <Button
                label="Editar chamado"
                icon="edit"
                variant="secondary"
                disabled={busy}
                onPress={onEdit}
                testID="ticket-edit"
              />
              <Button
                label="Excluir chamado"
                icon="delete"
                variant="destructive"
                disabled={busy || !canDelete(view.ticket)}
                accessibilityHint={
                  canDelete(view.ticket) ? undefined : 'Para excluir, primeiro resolva o chamado'
                }
                onPress={() => {
                  setDialog('delete');
                }}
                testID="ticket-delete"
              />
              {canDelete(view.ticket) ? null : (
                <Text variant="caption" tone="muted" align="center">
                  Para excluir, primeiro resolva o chamado.
                </Text>
              )}
            </View>
          </View>
        )}
      </ScreenState>

      <ResolveTicketDialog
        visible={dialog === 'resolve'}
        onDismiss={() => {
          setDialog('none');
        }}
        onConfirm={resolve}
      />
      <ConfirmDialog
        visible={dialog === 'delete'}
        title="Excluir chamado?"
        testID="confirm-delete"
        message="Dá para desfazer logo em seguida."
        confirmLabel="Excluir"
        destructive
        loading={busy}
        onConfirm={() => void remove()}
        onCancel={() => {
          setDialog('none');
        }}
      />
      <ConfirmDialog
        visible={dialog === 'discard'}
        title="Descartar alteração?"
        message="O chamado volta a ficar como estava antes desta alteração."
        confirmLabel="Descartar"
        destructive
        loading={busy}
        testID="confirm-discard"
        onConfirm={() => void discard()}
        onCancel={() => {
          setDialog('none');
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
});
