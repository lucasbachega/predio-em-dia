import { StyleSheet, View } from 'react-native';

import { formatCents } from '@/core/money';
import { Card, Icon, Text, useAppTheme } from '@/ui';

import type { Professional } from '../domain';

import { formatRating } from './labels';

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
      <View style={{ gap: theme.spacing.xs }}>
        <Text variant="bodyStrong">{professional.name}</Text>
        <View style={[styles.row, { gap: theme.spacing.md }]}>
          <View style={[styles.row, { gap: theme.spacing.xs }]}>
            <Icon name="star" size={16} tone="warning" />
            <Text variant="caption">{rating}</Text>
          </View>
          <View style={[styles.row, { gap: theme.spacing.xs }]}>
            <Icon name="location" size={16} tone="muted" />
            <Text variant="caption" tone="muted">
              {professional.region}
            </Text>
          </View>
        </View>
        {professional.bio === null ? null : (
          <Text variant="caption" tone="muted" numberOfLines={2}>
            {professional.bio}
          </Text>
        )}
        <Text variant="label" tone="primary">{`A partir de ${price}`}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
});
