import { useState, type ReactNode } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { useIsOnline } from '@/modules/connectivity/ConnectivityProvider';
import {
  ActivityBar,
  AnimatedItem,
  Fab,
  Screen,
  ScreenState,
  SegmentedControl,
  Text,
  useAppTheme,
  type ScreenStatus,
} from '@/components';

import type { TicketView } from '../../services';
import { compareForStatus, TICKET_STATUSES, type TicketId, type TicketStatus } from '../../model';

import { EMPTY_TAB, TAB_LABEL } from '../../labels';
import { SyncAlertButton, useLingering } from '../../components/SyncIndicator';
import { TicketCard } from '../../components/TicketCard';
import { useSyncStatus, useTicketList, useTicketSync } from '../../hooks/TicketsProvider';

function forTab(views: readonly TicketView[], status: TicketStatus): TicketView[] {
  const compare = compareForStatus(status);
  return views
    .filter((view) => view.ticket.status === status)
    .sort((a, b) => compare(a.ticket, b.ticket));
}

export interface TicketListScreenProps {
  readonly onOpen: (id: TicketId) => void;
  readonly onCreate: () => void;
  // Ação no canto do cabeçalho (a conta). Vem da rota para a feature não depender de auth.
  readonly headerRight?: ReactNode;
}

export function TicketListScreen({
  onOpen,
  onCreate,
  headerRight,
}: TicketListScreenProps): React.JSX.Element {
  const theme = useAppTheme();
  const online = useIsOnline();
  const [tab, setTab] = useState<TicketStatus>('open');
  const query = useTicketList();
  const sync = useTicketSync();
  const syncStatus = useSyncStatus();
  const [refreshing, setRefreshing] = useState(false);
  // Barra sob o título enquanto a fila trabalha (o "sincronizando" sem texto).
  const busy = useLingering(syncStatus.phase === 'syncing' && !refreshing);

  // Puxar para atualizar: envia o que estiver na fila e traz as mudanças do servidor.
  const refresh = async () => {
    setRefreshing(true);
    try {
      await sync.refresh();
      await query.refetch();
    } finally {
      setRefreshing(false);
    }
  };

  const views = query.data ?? [];
  const visible = forTab(views, tab);
  const options = TICKET_STATUSES.map((status) => ({
    value: status,
    label: TAB_LABEL[status],
    count: views.filter((view) => view.ticket.status === status).length,
  }));

  const status: ScreenStatus = query.isPending
    ? 'loading'
    : query.isError
      ? 'error'
      : visible.length === 0
        ? 'empty'
        : 'ready';

  const empty = EMPTY_TAB[tab];
  // No vazio de "Abertos" o próprio vazio já oferece criar; o botão flutuante seria repetido.
  const showFab = !(status === 'empty' && tab === 'open');

  const header = (
    <View>
      <View
        style={[
          styles.header,
          {
            paddingHorizontal: theme.spacing.lg,
            paddingTop: theme.spacing.sm,
            paddingBottom: theme.spacing.md,
            gap: theme.spacing.sm,
          },
        ]}
      >
        <View style={styles.title}>
          <Text variant="display">Chamados</Text>
        </View>
        <SyncAlertButton status={syncStatus} online={online} />
        {headerRight}
      </View>
      <View style={{ paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing.md }}>
        <SegmentedControl value={tab} options={options} onChange={setTab} testID="ticket-tabs" />
      </View>
      <ActivityBar active={busy} accessibilityLabel="Sincronizando" testID="sync-activity" />
    </View>
  );

  return (
    <Screen padded={false} header={header} testID="ticket-list">
      <View style={{ flex: 1, padding: status === 'ready' ? 0 : theme.spacing.lg }}>
        <ScreenState
          status={status}
          empty={
            tab === 'open'
              ? { ...empty, action: { label: 'Novo chamado', onPress: onCreate } }
              : empty
          }
          error={{
            message: 'Não foi possível carregar os chamados.',
            onRetry: () => void query.refetch(),
          }}
        >
          <FlatList
            data={visible}
            testID="ticket-list-scroll"
            keyExtractor={(view) => view.ticket.id}
            renderItem={({ item }) => (
              <AnimatedItem>
                <TicketCard view={item} onOpen={onOpen} />
              </AnimatedItem>
            )}
            contentContainerStyle={{
              padding: theme.spacing.lg,
              gap: theme.spacing.md,
              paddingBottom: 112,
            }}
            // Listas curtas na prática; janelas menores poupam memória em prédios com histórico longo.
            initialNumToRender={10}
            windowSize={7}
            removeClippedSubviews
            keyboardDismissMode="on-drag"
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => void refresh()}
                tintColor={theme.colors.primary}
                colors={[theme.colors.primary]}
              />
            }
          />
        </ScreenState>
      </View>
      {showFab ? (
        <Fab icon="add" label="Novo chamado" onPress={onCreate} testID="new-ticket" />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1 },
});
