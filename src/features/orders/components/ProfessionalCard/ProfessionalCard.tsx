import { StyleSheet, View } from 'react-native';

import { formatCents } from '@/modules/core/money';
import { Card, Icon, Text, useAppTheme } from '@/components';

import type { Professional } from '../../model';

import { formatRating } from '../../labels';

function initials(name: string): string {
  const words = name.split(/\s+/).filter((word) => word.length > 2);
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}

export function ProfessionalCard({
  professional,
  onPress,
}: {
  readonly professional: Professional;
  readonly onPress: () => void;
}): React.JSX.Element {
  const theme = useAppTheme();
  const price = formatCents(professional.priceFromCents);
  const rating = formatRating(professional.rating, professional.reviewsCount);

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`${professional.name}, nota ${rating}, ${professional.region}, a partir de ${price}`}
      testID={`professional-${professional.id}`}
    >
      <View style={[styles.row, { gap: theme.spacing.md }]}>
        <View
          style={[
            styles.avatar,
            { backgroundColor: theme.colors.primaryContainer, borderRadius: theme.radius.pill },
          ]}
        >
          <Text variant="label" tone="primary">
            {initials(professional.name)}
          </Text>
        </View>
        <View style={[styles.body, { gap: theme.spacing.xs }]}>
          <Text variant="bodyStrong">{professional.name}</Text>
          <View style={[styles.meta, { gap: theme.spacing.md }]}>
            <View style={[styles.meta, { gap: theme.spacing.xs }]}>
              <Icon name="star" size={16} tone="warning" />
              <Text variant="caption">{rating}</Text>
            </View>
            <Text variant="caption" tone="muted">
              {professional.region}
            </Text>
          </View>
          {professional.bio === null ? null : (
            <Text variant="caption" tone="muted" numberOfLines={2}>
              {professional.bio}
            </Text>
          )}
          <Text variant="label" tone="primary">{`A partir de ${price}`}</Text>
        </View>
        <Icon name="chevronRight" size={24} tone="muted" />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
});
