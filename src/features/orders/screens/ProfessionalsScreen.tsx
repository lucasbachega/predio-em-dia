import { useState } from 'react';
import { FlatList, View } from 'react-native';

import {
  CATEGORY_LABEL,
  TICKET_NOT_FOUND,
  useTicket,
  type Ticket,
  type TicketId,
} from '@/features/tickets';
import { useIsOnline } from '@/lib/network';
import {
  AnimatedItem,
  OfflineBanner,
  Screen,
  ScreenState,
  SearchField,
  Text,
  useAppTheme,
  screenStatus,
} from '@/components';

import { searchProfessionals, type ProfessionalId } from '../model/order';
import { orderErrorMessage } from '../messages';
import { ProfessionalCard } from '../components/ProfessionalCard';
import { useProfessionals } from '../hooks/queries';

export interface ProfessionalsScreenProps {
  readonly ticketId: TicketId;
  readonly onSelect: (professionalId: ProfessionalId) => void;
}

export function ProfessionalsScreen({
  ticketId,
  onSelect,
}: ProfessionalsScreenProps): React.JSX.Element {
  const ticket = useTicket(ticketId);
  if (!ticket.data) {
    return (
      <Screen>
        <ScreenState status={ticket.isPending ? 'loading' : 'error'} error={TICKET_NOT_FOUND}>
          {null}
        </ScreenState>
      </Screen>
    );
  }
  return <ProfessionalList ticket={ticket.data.ticket} onSelect={onSelect} />;
}

function ProfessionalList({
  ticket,
  onSelect,
}: {
  readonly ticket: Ticket;
  readonly onSelect: (professionalId: ProfessionalId) => void;
}) {
  const theme = useAppTheme();
  const online = useIsOnline();
  const [query, setQuery] = useState('');
  const professionals = useProfessionals(ticket.category);

  const visible = searchProfessionals(professionals.data ?? [], query);
  const searching = query.trim() !== '';
  const status = screenStatus(professionals, visible.length === 0);

  return (
    <Screen padded={false} banner={<OfflineBanner visible={!online} />} testID="professionals">
      <View style={{ padding: theme.spacing.lg, gap: theme.spacing.sm }}>
        <Text
          variant="caption"
          tone="muted"
        >{`${CATEGORY_LABEL[ticket.category]} · para "${ticket.title}"`}</Text>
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
            message: orderErrorMessage(professionals.error),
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
