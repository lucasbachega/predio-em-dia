import { StyleSheet, View } from 'react-native';

import { formatRelative } from '@/core/date';
import { Card, Icon, SyncStatusBadge, Tag, Text, useAppTheme, type AppColors } from '@/ui';

import type { TicketView } from '../application';
import type { TicketUrgency } from '../domain';

import { CATEGORY_LABEL, URGENCY_LABEL, URGENCY_TONE } from './labels';

const SYNC_SPOKEN = {
  synced: '',
  pending: ', pendente de envio',
  syncing: ', enviando',
  failed: ', não enviado',
};

// A faixa lateral reforça a urgência para quem varre a lista; o selo com texto é a informação.
function accent(colors: AppColors, urgency: TicketUrgency): string {
  if (urgency === 'high') return colors.danger;
  if (urgency === 'medium') return colors.warning;
  return colors.border;
}

export function TicketCard({
  view,
  onPress,
  now,
}: {
  readonly view: TicketView;
  readonly onPress: () => void;
  readonly now?: Date;
}): React.JSX.Element {
  const theme = useAppTheme();
  const { ticket, sync } = view;
  const urgency = URGENCY_LABEL[ticket.urgency];

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`${ticket.title}, ${ticket.location}, urgência ${urgency.toLowerCase()}${SYNC_SPOKEN[sync]}`}
      testID={`ticket-${ticket.id}`}
    >
      <View style={[styles.row, { gap: theme.spacing.md }]}>
        <View style={[styles.accent, { backgroundColor: accent(theme.colors, ticket.urgency) }]} />
        <View style={[styles.body, { gap: theme.spacing.xs }]}>
          <View style={[styles.titleRow, { gap: theme.spacing.sm }]}>
            <View style={styles.body}>
              <Text variant="bodyStrong" numberOfLines={2}>
                {ticket.title}
              </Text>
            </View>
            <Text variant="caption" tone="muted">
              {formatRelative(ticket.updatedAt, now)}
            </Text>
          </View>
          <View style={[styles.meta, { gap: theme.spacing.xs }]}>
            <Icon name={ticket.category} size={16} tone="muted" />
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {`${CATEGORY_LABEL[ticket.category]} · ${ticket.location}`}
            </Text>
          </View>
          <View style={[styles.meta, { gap: theme.spacing.md, marginTop: theme.spacing.xs }]}>
            <Tag label={urgency} tone={URGENCY_TONE[ticket.urgency]} />
            <SyncStatusBadge status={sync} />
          </View>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  accent: { width: 4, borderRadius: 2, alignSelf: 'stretch' },
  body: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start' },
  meta: { flexDirection: 'row', alignItems: 'center' },
});
