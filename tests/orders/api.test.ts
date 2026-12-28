import { createFakeSupabase, type FakeReply } from '@tests/fakes/supabase-fetch';
import type { OrderId, ProfessionalId } from '@/features/orders/model/order';

import {
  createSupabaseOrdersGateway,
  toOrderError,
} from '@/features/orders/data/supabase-orders-gateway';

const TICKET = 'aaaaaaaa-0000-4000-8000-000000000001';
const PRO = 'bbbbbbbb-0000-4000-8000-000000000001';
const ORDER = 'cccccccc-0000-4000-8000-000000000001';

function setup(reply: FakeReply) {
  const { client, requests } = createFakeSupabase(() => reply);
  return { gateway: createSupabaseOrdersGateway(client), requests };
}

const input = {
  ticketId: TICKET,
  professionalId: PRO as ProfessionalId,
  preferredDate: '2026-12-26',
  preferredPeriod: 'morning' as const,
  notes: null,
};

describe('gateway de pedidos (Supabase)', () => {
  it('lista os profissionais da categoria, convertendo a avaliação numérica', async () => {
    const { gateway, requests } = setup({
      status: 200,
      body: [
        {
          id: PRO,
          name: 'Serralheria Pinheiro',
          category: 'gates',
          rating: '4.8',
          reviews_count: 64,
          region: 'Zona Oeste',
          price_from_cents: 18_000,
          bio: null,
        },
      ],
    });

    const result = await gateway.listProfessionals('gates');

    expect(requests[0]?.url.pathname).toBe('/rest/v1/professionals');
    expect(requests[0]?.url.searchParams.get('category')).toBe('eq.gates');
    expect(result).toEqual({
      ok: true,
      value: [
        expect.objectContaining({ name: 'Serralheria Pinheiro', rating: 4.8, reviewsCount: 64 }),
      ],
    });
  });

  it('pede pela função request_service e devolve id e protocolo', async () => {
    const { gateway, requests } = setup({
      status: 200,
      body: { id: ORDER, protocol: 'PD-CCCCCCCC', status: 'requested' },
    });

    const result = await gateway.requestService({ ...input, notes: 'Portaria às 8h' });

    expect(requests[0]?.url.pathname).toBe('/rest/v1/rpc/request_service');
    expect(requests[0]?.body).toEqual({
      p_ticket_id: TICKET,
      p_professional_id: PRO,
      p_preferred_date: '2026-12-26',
      p_preferred_period: 'morning',
      p_notes: 'Portaria às 8h',
    });
    expect(result).toEqual({ ok: true, value: { id: ORDER, protocol: 'PD-CCCCCCCC' } });
  });

  it('busca o pedido ativo com o profissional', async () => {
    const { gateway, requests } = setup({
      status: 200,
      body: [
        {
          id: ORDER,
          ticket_id: TICKET,
          protocol: 'PD-CCCCCCCC',
          status: 'requested',
          preferred_date: '2026-12-26',
          preferred_period: 'afternoon',
          notes: null,
          price_from_cents: 18_000,
          created_at: '2026-12-24T22:00:00+00:00',
          professionals: { name: 'Serralheria Pinheiro', region: 'Zona Oeste', rating: 4.8 },
        },
      ],
    });

    const result = await gateway.activeOrder(TICKET);

    expect(requests[0]?.url.searchParams.get('status')).toBe('eq.requested');
    expect(result).toEqual({
      ok: true,
      value: expect.objectContaining({
        protocol: 'PD-CCCCCCCC',
        preferredPeriod: 'afternoon',
        professional: { name: 'Serralheria Pinheiro', region: 'Zona Oeste', rating: 4.8 },
      }),
    });
    expect(await setup({ status: 200, body: [] }).gateway.activeOrder(TICKET)).toEqual({
      ok: true,
      value: null,
    });
  });

  it('cancela pela função cancel_service', async () => {
    const { gateway, requests } = setup({ status: 200, body: { id: ORDER } });
    expect(await gateway.cancel(ORDER as OrderId)).toEqual({ ok: true, value: undefined });
    expect(requests[0]?.body).toEqual({ p_order_id: ORDER });
  });

  it.each([
    [{ status: 400, body: { code: 'P0001', message: 'ticket_not_open' } }, 'ticket_not_open'],
    [{ status: 400, body: { code: 'P0001', message: 'date_in_past' } }, 'date_in_past'],
    [{ status: 409, body: { code: '23505', message: 'duplicate key' } }, 'active_order_exists'],
    [{ status: 401, body: { code: 'PGRST301', message: 'JWT expired' } }, 'unauthorized'],
    [{ status: 500, body: { code: 'XX000', message: 'boom' } }, 'unavailable'],
    ['network_error', 'unavailable'],
    [{ status: 200, body: { nada: true } }, 'unavailable'],
  ] as const)('resposta %o vira %s', async (reply, error) => {
    expect(await setup(reply).gateway.requestService(input)).toEqual({ ok: false, error });
  });

  it('erro desconhecido do banco não vaza a mensagem', () => {
    expect(toOrderError({ error: { message: 'segredo interno' }, status: 400 })).toBe(
      'unavailable',
    );
  });
});
