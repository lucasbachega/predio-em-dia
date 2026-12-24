import { StyleSheet, View } from 'react-native';

import { Card, Icon, SyncStatusBadge, Tag, Text, useAppTheme } from '@/ui';

import type { TicketView } from '../application';

import { URGENCY_LABEL, URGENCY_TONE } from './labels';

const SYNC_SPOKEN = {
  synced: '',
  pending: ', pendente de envio',
  syncing: ', enviando',
  failed: ', falhou ao enviar',
};

export function TicketCard({
  view,
  onPress,
}: {
  readonly view: TicketView;
  readonly onPress: () => void;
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
      <View style={{ gap: theme.spacing.sm }}>
        <Text variant="bodyStrong" numberOfLines={2}>
          {ticket.title}
        </Text>
        <View style={[styles.row, { gap: theme.spacing.xs }]}>
          <Icon name="location" size={16} tone="muted" />
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {ticket.location}
          </Text>
        </View>
        <View style={[styles.row, { gap: theme.spacing.md }]}>
          <Tag label={urgency} tone={URGENCY_TONE[ticket.urgency]} />
          <SyncStatusBadge status={sync} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
});
