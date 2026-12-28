import { useState } from 'react';
import { FlatList, View } from 'react-native';

import { useIsOnline } from '@/modules/connectivity/ConnectivityProvider';
import {
  AnimatedItem,
  OfflineBanner,
  Screen,
  ScreenState,
  SearchField,
  Text,
  useAppTheme,
  type ScreenStatus,
} from '@/components';

import { searchProfessionals, type ProfessionalId, type TicketForOrder } from '../../model';

import { queryErrorMessage } from '../../messages';
import { ProfessionalCard } from '../../components/ProfessionalCard';
import { useProfessionals } from '../../hooks/OrdersProvider';

export interface ProfessionalsScreenProps {
  readonly ticket: TicketForOrder;
  readonly categoryLabel: string;
  readonly onSelect: (professionalId: ProfessionalId) => void;
}

export function ProfessionalsScreen({
  ticket,
  categoryLabel,
  onSelect,
}: ProfessionalsScreenProps): React.JSX.Element {
  const theme = useAppTheme();
  const online = useIsOnline();
  const [query, setQuery] = useState('');
  const professionals = useProfessionals(ticket.category);

  const visible = searchProfessionals(professionals.data ?? [], query);
  const searching = query.trim() !== '';
  const status: ScreenStatus = professionals.isPending
    ? 'loading'
    : professionals.isError
      ? 'error'
      : visible.length === 0
        ? 'empty'
        : 'ready';

  return (
    <Screen padded={false} banner={<OfflineBanner visible={!online} />} testID="professionals">
      <View style={{ padding: theme.spacing.lg, gap: theme.spacing.sm }}>
        <Text variant="caption" tone="muted">{`${categoryLabel} · para "${ticket.title}"`}</Text>
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar profissional pelo nome"
          testID="professional-search"
        />
      </View>
      <View style={{ flex: 1, paddingHorizontal: status === 'ready' ? 0 : theme.spacing.lg }}>
        <ScreenState
          status={status}
          empty={
            searching
              ? { title: `Nenhum profissional encontrado para "${query.trim()}"` }
              : { title: 'Nenhum profissional disponível nesta categoria' }
          }
          error={{
            message: queryErrorMessage(professionals.error),
            onRetry: () => void professionals.refetch(),
          }}
        >
          <FlatList
            data={visible}
            keyExtractor={(professional) => professional.id}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={{
              paddingHorizontal: theme.spacing.lg,
              paddingBottom: theme.spacing.xl,
              gap: theme.spacing.md,
            }}
            renderItem={({ item }) => (
              <AnimatedItem>
                <ProfessionalCard
                  professional={item}
                  onPress={() => {
                    onSelect(item.id);
                  }}
                />
              </AnimatedItem>
            )}
          />
        </ScreenState>
      </View>
    </Screen>
  );
}
