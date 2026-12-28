import { z } from 'zod';

import type { TicketCategory } from '@contracts/ticket.ts';
import type { Brand } from '@/utils/brand';

// O que é um pedido ao Gisul, o formulário de pedido e as regras de datas e de busca.
// Só regras: sem banco, sem rede e sem tela.

export type ProfessionalId = Brand<string, 'ProfessionalId'>;
export type OrderId = Brand<string, 'OrderId'>;

export const PREFERRED_PERIODS = ['morning', 'afternoon'] as const;
export type PreferredPeriod = (typeof PREFERRED_PERIODS)[number];

export type OrderStatus = 'requested' | 'cancelled';

export interface Professional {
  readonly id: ProfessionalId;
  readonly name: string;
  readonly category: TicketCategory;
  readonly rating: number;
  readonly reviewsCount: number;
  readonly region: string;
  readonly priceFromCents: number;
  readonly bio: string | null;
}

export interface OrderSummary {
  readonly id: OrderId;
  readonly ticketId: string;
  readonly protocol: string;
  readonly status: OrderStatus;
  readonly preferredDate: string;
  readonly preferredPeriod: PreferredPeriod;
  readonly notes: string | null;
  // Preço de referência copiado no momento do pedido.
  readonly priceFromCents: number;
  readonly createdAt: string;
  readonly professional: {
    readonly name: string;
    readonly region: string;
    readonly rating: number;
  };
}

export interface RequestServiceInput {
  readonly ticketId: string;
  readonly professionalId: ProfessionalId;
  readonly preferredDate: string;
  readonly preferredPeriod: PreferredPeriod;
  readonly notes: string | null;
}

export interface CreatedOrder {
  readonly id: OrderId;
  readonly protocol: string;
}

// Por que um pedido não foi feito. Cada código tem a sua mensagem em messages.ts.
export type OrderError =
  | 'offline'
  | 'ticket_not_synced'
  | 'ticket_not_found'
  | 'ticket_not_open'
  | 'active_order_exists'
  | 'professional_invalid'
  | 'date_in_past'
  | 'order_not_found'
  | 'order_not_active'
  | 'unauthorized'
  | 'unavailable';

export const orderFormSchema = z.object({
  preferredDate: z.iso.date({ error: 'Escolha uma data' }),
  preferredPeriod: z.enum(PREFERRED_PERIODS, { error: 'Escolha um turno' }),
  notes: z
    .string()
    .trim()
    .max(300, { error: 'Use no máximo 300 caracteres' })
    .transform((value) => (value === '' ? null : value)),
});

export type OrderFormInput = z.input<typeof orderFormSchema>;
export type OrderFormValues = z.output<typeof orderFormSchema>;

export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${String(date.getFullYear())}-${month}-${day}`;
}

// A partir de amanhã no fuso do aparelho: nunca cai no passado para o banco, que compara em UTC.
export function availableDates(today: Date, count = 14): string[] {
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + index + 1);
    return toIsoDate(date);
  });
}

export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

// Busca por nome sem acento nem maiúsculas; melhor avaliados primeiro.
export function searchProfessionals(
  professionals: readonly Professional[],
  query: string,
): Professional[] {
  const term = normalizeForSearch(query);
  return professionals
    .filter((professional) => term === '' || normalizeForSearch(professional.name).includes(term))
    .sort((a, b) => b.rating - a.rating || b.reviewsCount - a.reviewsCount);
}
