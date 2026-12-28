import { StyleSheet, View } from 'react-native';

import { formatRelative } from '@/utils/date';
import { Card, Icon, SyncStatusBadge, Tag, Text, toneContainer, useAppTheme } from '@/components';

import type { TicketView } from '../services/ticket-store';
import type { TicketId } from '../model/ticket';

import { CATEGORY_LABEL, URGENCY_LABEL, URGENCY_TONE } from '../labels';

const SYNC_SPOKEN = {
  synced: '',
  pending: ', pendente de envio',
  syncing: ', enviando',
  failed: ', não enviado',
};

export function TicketCard({
  view,
  onOpen,
  now,
}: {
  readonly view: TicketView;
  readonly onOpen: (id: TicketId) => void;
  readonly now?: Date;
}): React.JSX.Element {
  const theme = useAppTheme();
  const { ticket, sync } = view;
  const urgency = URGENCY_LABEL[ticket.urgency];
  const tone = URGENCY_TONE[ticket.urgency];

  return (
    <Card
      onPress={() => {
        onOpen(ticket.id);
      }}
      accessibilityLabel={`${ticket.title}, ${ticket.location}, urgência ${urgency.toLowerCase()}${SYNC_SPOKEN[sync]}`}
      testID={`ticket-${ticket.id}`}
    >
      <View style={[styles.row, { gap: theme.spacing.md }]}>
        <View
          style={[
            styles.avatar,
            { borderRadius: theme.radius.md, backgroundColor: toneContainer(theme.colors, tone) },
          ]}
        >
          <Icon name={ticket.category} size={22} tone={tone} />
        </View>
        <View style={[styles.body, { gap: 2 }]}>
          <View style={[styles.row, { gap: theme.spacing.sm }]}>
            <View style={styles.body}>
              <Text variant="bodyStrong" numberOfLines={2}>
                {ticket.title}
              </Text>
            </View>
            <Text variant="caption" tone="muted">
              {formatRelative(ticket.updatedAt, now)}
            </Text>
          </View>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {`${ticket.location} · ${CATEGORY_LABEL[ticket.category]}`}
          </Text>
          <View style={[styles.footer, { marginTop: theme.spacing.sm }]}>
            <Tag label={urgency} tone={tone} />
            <SyncStatusBadge status={sync} />
          </View>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  avatar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
