import { useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';

import { useIsOnline } from '@/core/ConnectivityProvider';
import {
  AnimatedItem,
  Fab,
  OfflineBanner,
  Screen,
  ScreenState,
  SegmentedControl,
  useAppTheme,
  type ScreenStatus,
} from '@/ui';

import type { TicketView } from '../application';
import { compareForStatus, TICKET_STATUSES, type TicketId, type TicketStatus } from '../domain';

import { EMPTY_TAB, TAB_LABEL } from './labels';
import { SyncStatusLine } from './SyncStatusLine';
import { TicketCard } from './TicketCard';
import { useSyncStatus, useTicketList, useTicketSync } from './TicketsProvider';

function forTab(views: readonly TicketView[], status: TicketStatus): TicketView[] {
  const compare = compareForStatus(status);
  return views
    .filter((view) => view.ticket.status === status)
    .sort((a, b) => compare(a.ticket, b.ticket));
}

export interface TicketListScreenProps {
  readonly onOpen: (id: TicketId) => void;
  readonly onCreate: () => void;
}

export function TicketListScreen({ onOpen, onCreate }: TicketListScreenProps): React.JSX.Element {
  const theme = useAppTheme();
  const online = useIsOnline();
  const [tab, setTab] = useState<TicketStatus>('open');
  const query = useTicketList();
  const sync = useTicketSync();
  const syncStatus = useSyncStatus();
  const [refreshing, setRefreshing] = useState(false);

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

  return (
    <Screen padded={false} banner={<OfflineBanner visible={!online} />} testID="ticket-list">
      <View
        style={{
          paddingHorizontal: theme.spacing.lg,
          paddingTop: theme.spacing.md,
          gap: theme.spacing.sm,
        }}
      >
        <SegmentedControl value={tab} options={options} onChange={setTab} testID="ticket-tabs" />
        <SyncStatusLine status={syncStatus} />
      </View>
      <View style={{ flex: 1, padding: status === 'ready' ? 0 : theme.spacing.lg }}>
        <ScreenState
          status={status}
          empty={
            tab === 'open'
              ? { ...empty, action: { label: 'Novo chamado', onPress: onCreate } }
              : empty
          }
          error={{
            message: 'Não foi possível ler os chamados deste aparelho.',
            onRetry: () => void query.refetch(),
          }}
        >
          <FlatList
            data={visible}
            testID="ticket-list-scroll"
            keyExtractor={(view) => view.ticket.id}
            renderItem={({ item }) => (
              <AnimatedItem>
                <TicketCard
                  view={item}
                  onPress={() => {
                    onOpen(item.ticket.id);
                  }}
                />
              </AnimatedItem>
            )}
            contentContainerStyle={{
              padding: theme.spacing.lg,
              gap: theme.spacing.md,
              paddingBottom: 96,
            }}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />
            }
          />
        </ScreenState>
      </View>
      <Fab icon="add" label="Novo chamado" onPress={onCreate} testID="new-ticket" />
    </Screen>
  );
}
