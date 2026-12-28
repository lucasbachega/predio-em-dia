import type { EmptyStateProps, IconTone, SelectOption } from '@/components';

import {
  TICKET_CATEGORIES,
  TICKET_URGENCIES,
  type TicketCategory,
  type TicketStatus,
  type TicketUrgency,
} from './model/ticket';

export const CATEGORY_LABEL: Readonly<Record<TicketCategory, string>> = {
  electrical: 'Elétrica',
  plumbing: 'Hidráulica',
  gates: 'Portões e serralheria',
  painting: 'Pintura e alvenaria',
  cleaning: 'Limpeza',
};

export const CATEGORY_OPTIONS: readonly SelectOption<TicketCategory>[] = TICKET_CATEGORIES.map(
  (category) => ({ value: category, label: CATEGORY_LABEL[category], icon: category }),
);

export const URGENCY_LABEL: Readonly<Record<TicketUrgency, string>> = {
  low: 'Baixa',
  medium: 'Média',
  high: 'Alta',
};

export const URGENCY_OPTIONS = TICKET_URGENCIES.map((urgency) => ({
  value: urgency,
  label: URGENCY_LABEL[urgency],
}));

export const URGENCY_TONE: Readonly<Record<TicketUrgency, IconTone>> = {
  low: 'muted',
  medium: 'warning',
  high: 'danger',
};

export const STATUS_LABEL: Readonly<Record<TicketStatus, string>> = {
  open: 'Aberto',
  in_progress: 'Em andamento',
  resolved: 'Resolvido',
};

export const STATUS_TONE: Readonly<Record<TicketStatus, IconTone>> = {
  open: 'primary',
  in_progress: 'warning',
  resolved: 'success',
};

export const TAB_LABEL: Readonly<Record<TicketStatus, string>> = {
  open: 'Abertos',
  in_progress: 'Em andamento',
  resolved: 'Resolvidos',
};

export const EMPTY_TAB: Readonly<Record<TicketStatus, EmptyStateProps>> = {
  open: {
    title: 'Tudo em dia',
    message: 'Nenhum chamado aberto.',
  },
  in_progress: {
    title: 'Nenhum chamado em andamento',
    message: 'Quando você chamar um profissional, o chamado aparece aqui.',
  },
  resolved: { title: 'Nenhum chamado resolvido ainda' },
};
