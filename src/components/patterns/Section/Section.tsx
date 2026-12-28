import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Card } from '../../primitives/Card';
import { Text } from '../../primitives/Text';
import { useAppTheme } from '../../theme/ThemeProvider';

// Bloco de conteúdo numa superfície elevada, com título opcional (ex.: "Detalhes", "Resolução").
export function Section({
  title,
  children,
  testID,
}: {
  readonly title?: string;
  readonly children: ReactNode;
  readonly testID?: string;
}): React.JSX.Element {
  const theme = useAppTheme();
  return (
    <Card {...(testID === undefined ? {} : { testID })}>
      <View style={{ gap: theme.spacing.md }}>
        {title === undefined ? null : (
          <Text variant="label" tone="muted">
            {title}
          </Text>
        )}
        {children}
      </View>
    </Card>
  );
}

// Linha de dado com rótulo em cima; o ícone ajuda a varrer a seção com os olhos.
export function InfoRow({
  label,
  value,
  icon,
}: {
  readonly label: string;
  readonly value: string;
  readonly icon?: ReactNode;
}): React.JSX.Element {
  const theme = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', gap: theme.spacing.md, alignItems: 'flex-start' }}>
      {icon === undefined ? null : <View style={{ paddingTop: 2 }}>{icon}</View>}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="caption" tone="muted">
          {label}
        </Text>
        <Text>{value}</Text>
      </View>
    </View>
  );
}
