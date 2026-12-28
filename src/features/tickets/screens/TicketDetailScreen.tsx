import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useIsOnline } from '@/modules/connectivity';
import {
  Button,
  ConfirmDialog,
  IconButton,
  OfflineBanner,
  Screen,
  ScreenState,
  SyncStatusBadge,
  Tag,
  Text,
  useAppTheme,
  useFeedback,
  screenStatus,
} from '@/components';

import { canDelete, canTransition } from '../model/rules';
import type { ResolutionValues } from '../model/schema';
import type { TicketId } from '../model/ticket';

import { STATUS_LABEL, STATUS_TONE, URGENCY_LABEL, URGENCY_TONE } from '../labels';
import { ProfessionalAction } from '../components/ProfessionalAction';
import { ResolveTicketDialog } from '../components/ResolveTicketDialog';
import { SyncFailureCard } from '../components/SyncFailureCard';
import { TicketInfo } from '../components/TicketInfo';
import { useTicket } from '../hooks/queries';
import {
  useDiscardChange,
  useIsSavingTicket,
  useRemoveTicket,
  useReopenTicket,
  useResolveTicket,
  useRestoreTicket,
  useRetrySync,
} from '../hooks/mutations';

const UNDO_SNACKBAR_MS = 6_000;

export interface TicketDetailScreenProps {
  readonly id: TicketId;
  readonly onEdit: () => void;
  readonly onDeleted: () => void;
  readonly onRequestProfessional?: () => void;
  readonly onViewOrder?: () => void;
}

export function TicketDetailScreen({
  id,
  onEdit,
  onDeleted,
  onRequestProfessional,
  onViewOrder,
}: TicketDetailScreenProps): React.JSX.Element {
  const theme = useAppTheme();
  const feedback = useFeedback();
  const online = useIsOnline();
  const query = useTicket(id);
  const [dialog, setDialog] = useState<'none' | 'resolve' | 'delete' | 'discard'>('none');
  const resolveTicket = useResolveTicket(id);
  const reopenTicket = useReopenTicket(id);
  const removeTicket = useRemoveTicket(id);
  const restoreTicket = useRestoreTicket();
  const retrySync = useRetrySync(id);
  const discardChange = useDiscardChange(id);
  const busy = useIsSavingTicket(id);

  const close = () => {
    setDialog('none');
  };

  const resolve = (values: ResolutionValues) =>
    resolveTicket.mutateAsync(values).then(close, () => undefined);

  const remove = () => {
    removeTicket.mutate(undefined, {
      onSuccess: () => {
        close();
        onDeleted();
        feedback.show({
          message: 'Chamado excluído',
          action: { label: 'Desfazer', onPress: () => void restoreTicket(id) },
          durationMs: UNDO_SNACKBAR_MS,
        });
      },
    });
  };

  const discard = () => {
    discardChange.mutate(undefined, { onSettled: close });
  };

  const view = query.data ?? null;
  const status = screenStatus({ isPending: query.isPending, isError: view === null });

  return (
    <Screen scrollable banner={<OfflineBanner visible={!online} />} testID="ticket-detail">
      <ScreenState
        status={status}
        error={{
          title: 'Chamado não encontrado',
          message: 'Ele pode ter sido excluído.',
        }}
      >
        {view === null ? null : (
          <View style={{ gap: theme.spacing.xl }}>
            <View style={{ gap: theme.spacing.md }}>
              <View style={[styles.titleRow, { gap: theme.spacing.md }]}>
                <View style={styles.flex}>
                  <Text variant="headline">{view.ticket.title}</Text>
                </View>
                <IconButton
                  icon="edit"
                  label="Editar chamado"
                  disabled={busy}
                  onPress={onEdit}
                  testID="ticket-edit"
                />
              </View>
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
              <SyncFailureCard
                errorCode={view.syncError}
                busy={busy}
                onRetry={() => {
                  retrySync.mutate();
                }}
                onDiscard={() => {
                  setDialog('discard');
                }}
              />
            ) : null}

            <View style={{ gap: theme.spacing.sm }}>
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
                  size="lg"
                  fullWidth
                  variant="secondary"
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
                  size="lg"
                  fullWidth
                  variant="secondary"
                  disabled={busy}
                  onPress={() => {
                    reopenTicket.mutate();
                  }}
                  testID="ticket-reopen"
                />
              ) : null}
            </View>

            <TicketInfo ticket={view.ticket} />

            {canDelete(view.ticket) ? (
              <Button
                label="Excluir chamado"
                icon="delete"
                variant="destructive"
                disabled={busy}
                onPress={() => {
                  setDialog('delete');
                }}
                testID="ticket-delete"
              />
            ) : null}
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
        onConfirm={remove}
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
        onConfirm={discard}
        onCancel={() => {
          setDialog('none');
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1 },
});
