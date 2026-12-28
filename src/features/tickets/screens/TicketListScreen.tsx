import { useState, type ReactNode } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { useIsOnline } from '@/modules/connectivity';
import {
  ActivityBar,
  AnimatedItem,
  EmptyState,
  OfflineBanner,
  Fab,
  Screen,
  ScreenState,
  SegmentedControl,
  Text,
  useAppTheme,
  screenStatus,
} from '@/components';

import type { TicketView } from '../services/ticket-store';
import { compareForStatus } from '../model/rules';
import { TICKET_STATUSES, type TicketId, type TicketStatus } from '../model/ticket';

import { EMPTY_TAB, TAB_LABEL } from '../labels';
import { SyncAlertButton, useLingering } from '../components/SyncIndicator';
import { TicketCard } from '../components/TicketCard';
import { useSyncStatus, useTicketList } from '../hooks/queries';
import { useRefreshTickets } from '../hooks/mutations';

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
  const syncStatus = useSyncStatus();
  const refresh = useRefreshTickets();
  // Barra sob o título enquanto a fila trabalha (o "sincronizando" sem texto).
  const busy = useLingering(syncStatus.phase === 'syncing' && !refresh.isPending);

  const views = query.data ?? [];
  const visible = forTab(views, tab);
  const options = TICKET_STATUSES.map((status) => ({
    value: status,
    label: TAB_LABEL[status],
    count: views.filter((view) => view.ticket.status === status).length,
  }));

  const status = screenStatus(query, visible.length === 0);

  const emptyState =
    tab === 'open'
      ? { ...EMPTY_TAB.open, action: { label: 'Novo chamado', onPress: onCreate } }
      : EMPTY_TAB[tab];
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
        <SyncAlertButton status={syncStatus} />
        {headerRight}
      </View>
      <View style={{ paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing.md }}>
        <SegmentedControl value={tab} options={options} onChange={setTab} testID="ticket-tabs" />
      </View>
      <ActivityBar active={busy} accessibilityLabel="Sincronizando" testID="sync-activity" />
    </View>
  );

  return (
    <Screen
      padded={false}
      header={header}
      banner={<OfflineBanner visible={!online} />}
      testID="ticket-list"
    >
      <View
        style={[
          styles.content,
          (status === 'loading' || status === 'error') && { padding: theme.spacing.lg },
        ]}
      >
        {/* Vazio também fica dentro da lista: assim dá para puxar e atualizar mesmo sem chamados. */}
        <ScreenState
          status={status === 'empty' ? 'ready' : status}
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
            ListEmptyComponent={<EmptyState {...emptyState} />}
            contentContainerStyle={[
              { padding: theme.spacing.lg, gap: theme.spacing.md, paddingBottom: 112 },
              visible.length === 0 && styles.emptyContent,
            ]}
            // Janelas menores poupam memória quando o prédio tem muito histórico.
            initialNumToRender={10}
            windowSize={7}
            removeClippedSubviews
            keyboardDismissMode="on-drag"
            refreshControl={
              <RefreshControl
                refreshing={refresh.isPending}
                onRefresh={() => {
                  refresh.mutate();
                }}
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
  content: { flex: 1 },
  emptyContent: { flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1 },
});
