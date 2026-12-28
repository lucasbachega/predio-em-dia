import { Icon, InfoRow, Section } from '@/components';
import { formatDateTime } from '@/utils/date';
import { formatCents } from '@/utils/money';

import { CATEGORY_LABEL } from '../labels';
import type { Ticket } from '../model/ticket';

// Seções de leitura do chamado: detalhes sempre, resolução só quando resolvido.
export function TicketInfo({ ticket }: { readonly ticket: Ticket }): React.JSX.Element {
  return (
    <>
      <Details ticket={ticket} />
      <Resolution ticket={ticket} />
    </>
  );
}

function Details({ ticket }: { readonly ticket: Ticket }) {
  return (
    <Section title="Detalhes">
      <InfoRow
        icon={<Icon name="location" size={20} tone="muted" />}
        label="Local"
        value={ticket.location}
      />
      <InfoRow
        icon={<Icon name={ticket.category} size={20} tone="muted" />}
        label="Categoria"
        value={CATEGORY_LABEL[ticket.category]}
      />
      <InfoRow
        icon={<Icon name="calendar" size={20} tone="muted" />}
        label="Aberto em"
        value={formatDateTime(ticket.createdAt)}
      />
      {ticket.assignedProfessionalName === null ? null : (
        <InfoRow
          icon={<Icon name="professional" size={20} tone="muted" />}
          label="Profissional"
          value={ticket.assignedProfessionalName}
        />
      )}
      {ticket.description === null ? null : (
        <InfoRow label="Descrição" value={ticket.description} />
      )}
    </Section>
  );
}

function Resolution({ ticket }: { readonly ticket: Ticket }) {
  if (ticket.status !== 'resolved') return null;
  return (
    <Section title="Resolução">
      {ticket.resolvedAt === null ? null : (
        <InfoRow
          icon={<Icon name="check" size={20} tone="success" />}
          label="Resolvido em"
          value={formatDateTime(ticket.resolvedAt)}
        />
      )}
      <InfoRow
        icon={<Icon name="receipt" size={20} tone="muted" />}
        label="Custo"
        value={
          ticket.resolutionCostCents === null
            ? 'Não informado'
            : formatCents(ticket.resolutionCostCents)
        }
      />
      {ticket.resolutionNote === null ? null : (
        <InfoRow label="Observação" value={ticket.resolutionNote} />
      )}
    </Section>
  );
}
