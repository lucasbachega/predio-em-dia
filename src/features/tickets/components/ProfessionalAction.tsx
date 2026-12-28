import { Button } from '@/components';

import { canRequestProfessional } from '../model/rules';
import type { Ticket } from '../model/ticket';

// Próximo passo com o Gisul: chamar profissional (aberto) ou ver o pedido (em andamento).
export function ProfessionalAction({
  ticket,
  online,
  onRequestProfessional,
  onViewOrder,
}: {
  readonly ticket: Ticket;
  readonly online: boolean;
  readonly onRequestProfessional?: () => void;
  readonly onViewOrder?: () => void;
}) {
  if (ticket.status === 'in_progress' && onViewOrder !== undefined) {
    return (
      <Button
        label="Ver pedido"
        icon="professional"
        size="lg"
        fullWidth
        onPress={onViewOrder}
        testID="ticket-view-order"
      />
    );
  }
  if (ticket.status !== 'open' || onRequestProfessional === undefined) return null;
  const allowed = canRequestProfessional(ticket, online);
  return (
    <Button
      label="Chamar profissional"
      icon="professional"
      size="lg"
      fullWidth
      disabled={!allowed}
      accessibilityHint={allowed ? undefined : 'Precisa de internet para chamar um profissional'}
      onPress={onRequestProfessional}
      testID="ticket-request-professional"
    />
  );
}
