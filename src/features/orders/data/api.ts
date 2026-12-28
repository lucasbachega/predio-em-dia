import { z } from 'zod';

import { TicketCategory } from '@contracts/ticket.ts';
import type { AppSupabaseClient } from '@/lib/supabase';
import { failure, success, type Result } from '@/utils/result';

import {
  PREFERRED_PERIODS,
  type CreatedOrder,
  type OrderError,
  type OrderId,
  type OrderSummary,
  type Professional,
  type ProfessionalId,
  type RequestServiceInput,
} from '../model/order';

// Os pedidos no servidor (Supabase: tabelas com RLS e funções SQL). Com a integração real do
// Gisul, este é o arquivo que muda; o resto da feature continua igual.
export interface OrdersApi {
  readonly listProfessionals: (
    category: TicketCategory,
  ) => Promise<Result<readonly Professional[], OrderError>>;
  readonly requestService: (
    input: RequestServiceInput,
  ) => Promise<Result<CreatedOrder, OrderError>>;
  readonly activeOrder: (ticketId: string) => Promise<Result<OrderSummary | null, OrderError>>;
  readonly cancel: (orderId: OrderId) => Promise<Result<void, OrderError>>;
}

const ProfessionalRow = z
  .object({
    id: z.uuid(),
    name: z.string(),
    category: TicketCategory,
    rating: z.coerce.number(),
    reviews_count: z.number().int(),
    region: z.string(),
    price_from_cents: z.number().int(),
    bio: z.string().nullable(),
  })
  .transform((row): Professional => ({
    id: row.id as ProfessionalId,
    name: row.name,
    category: row.category,
    rating: row.rating,
    reviewsCount: row.reviews_count,
    region: row.region,
    priceFromCents: row.price_from_cents,
    bio: row.bio,
  }));

const OrderRow = z
  .object({
    id: z.uuid(),
    ticket_id: z.uuid(),
    protocol: z.string(),
    status: z.enum(['requested', 'cancelled']),
    preferred_date: z.iso.date(),
    preferred_period: z.enum(PREFERRED_PERIODS),
    notes: z.string().nullable(),
    price_from_cents: z.number().int(),
    created_at: z.string(),
    professionals: z.object({ name: z.string(), region: z.string(), rating: z.coerce.number() }),
  })
  .transform((row): OrderSummary => ({
    id: row.id as OrderId,
    ticketId: row.ticket_id,
    protocol: row.protocol,
    status: row.status,
    preferredDate: row.preferred_date,
    preferredPeriod: row.preferred_period,
    notes: row.notes,
    priceFromCents: row.price_from_cents,
    createdAt: row.created_at,
    professional: row.professionals,
  }));

const CreatedRow = z.object({ id: z.uuid(), protocol: z.string() });

// Mensagens de `raise exception` das funções SQL que o app sabe explicar.
const KNOWN_ERRORS = new Set<OrderError>([
  'ticket_not_found',
  'ticket_not_open',
  'professional_invalid',
  'date_in_past',
  'order_not_found',
  'order_not_active',
]);

interface PostgrestFailure {
  readonly error: { readonly code?: string; readonly message: string };
  readonly status: number;
}

export function toOrderError({ error, status }: PostgrestFailure): OrderError {
  if (status === 401) return 'unauthorized';
  // Índice único de pedido ativo por chamado.
  if (error.code === '23505') return 'active_order_exists';
  const known = [...KNOWN_ERRORS].find((code) => code === error.message);
  return known ?? 'unavailable';
}

const ORDER_COLUMNS =
  'id, ticket_id, protocol, status, preferred_date, preferred_period, notes, price_from_cents, created_at, professionals (name, region, rating)';

export function createOrdersApi(client: AppSupabaseClient): OrdersApi {
  return {
    listProfessionals: async (category) => {
      const response = await client
        .from('professionals')
        .select('id, name, category, rating, reviews_count, region, price_from_cents, bio')
        .eq('category', category)
        .order('rating', { ascending: false });
      if (response.error !== null) return failure(toOrderError(response));
      const rows = z.array(ProfessionalRow).safeParse(response.data);
      return rows.success ? success(rows.data) : failure('unavailable');
    },

    requestService: async (input) => {
      const response = await client.rpc('request_service', {
        p_ticket_id: input.ticketId,
        p_professional_id: input.professionalId,
        p_preferred_date: input.preferredDate,
        p_preferred_period: input.preferredPeriod,
        ...(input.notes === null ? {} : { p_notes: input.notes }),
      });
      if (response.error !== null) return failure(toOrderError(response));
      const row = CreatedRow.safeParse(response.data);
      return row.success
        ? success({ id: row.data.id as OrderId, protocol: row.data.protocol })
        : failure('unavailable');
    },

    activeOrder: async (ticketId) => {
      const response = await client
        .from('service_orders')
        .select(ORDER_COLUMNS)
        .eq('ticket_id', ticketId)
        .eq('status', 'requested')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (response.error !== null) return failure(toOrderError(response));
      if (response.data === null) return success(null);
      const row = OrderRow.safeParse(response.data);
      return row.success ? success(row.data) : failure('unavailable');
    },

    cancel: async (orderId) => {
      const response = await client.rpc('cancel_service', { p_order_id: orderId });
      return response.error === null ? success(undefined) : failure(toOrderError(response));
    },
  };
}
