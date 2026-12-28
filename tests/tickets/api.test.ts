import type { OutboxOperation } from '@/modules/offline';

import { createFakeSupabase, type FakeReply } from '@tests/fakes/supabase-fetch';

import { createSupabaseTicketTransport } from '@/features/tickets/data/supabase-ticket-transport';

const ID = 'aaaaaaaa-0000-4000-8000-000000000001';
const OP_ID = '00000000-0000-4000-8000-000000000001';

const ROW = {
  id: ID,
  user_id: '11111111-1111-4111-8111-111111111111',
  title: 'Portão',
  description: null,
  location: 'Garagem',
  category: 'gates',
  urgency: 'high',
  status: 'open',
  assigned_professional_name: null,
  resolved_at: null,
  resolution_cost_cents: null,
  resolution_note: null,
  version: 2,
  created_at: '2026-12-24T12:00:00.000001+00:00',
  updated_at: '2026-12-24T12:00:00.123456+00:00',
  deleted_at: null,
};

function anOperation(overrides: Partial<OutboxOperation> = {}): OutboxOperation {
  return {
    seq: 1,
    opId: OP_ID,
    entity: 'ticket',
    entityId: ID,
    kind: 'update',
    payload: { title: 'Novo' },
    baseVersion: 1,
    status: 'in_flight',
    attempts: 1,
    nextAttemptAt: 0,
    lastError: null,
    createdAt: 0,
    ...overrides,
  };
}

function setup(reply: (url: URL, body: unknown) => FakeReply) {
  const { client, requests } = createFakeSupabase((request) => reply(request.url, request.body));
  return { transport: createSupabaseTicketTransport(client), requests };
}

describe('transporte Supabase da fila', () => {
  describe('push', () => {
    it('converte as operações para o contrato e devolve os resultados', async () => {
      const { transport, requests } = setup(() => ({
        status: 200,
        body: { results: [{ opId: OP_ID, status: 'applied', record: { ...TICKET_RECORD } }] },
      }));

      const result = await transport.push([anOperation()]);

      expect(requests[0]?.url.pathname).toBe('/functions/v1/sync-push');
      expect(requests[0]?.body).toEqual({
        ops: [
          {
            opId: OP_ID,
            entity: 'ticket',
            entityId: ID,
            kind: 'update',
            baseVersion: 1,
            patch: { title: 'Novo' },
          },
        ],
      });
      expect(result).toEqual({ ok: true, value: [expect.objectContaining({ status: 'applied' })] });
    });

    it('operação fora do contrato vira rejeição definitiva sem ir ao servidor', async () => {
      const { transport, requests } = setup(() => ({ status: 500 }));

      const result = await transport.push([anOperation({ baseVersion: null })]);

      expect(requests).toHaveLength(0);
      expect(result).toEqual({
        ok: true,
        value: [{ opId: OP_ID, status: 'rejected', code: 'invalid_local_op', retryable: false }],
      });
    });

    it.each([
      [401, { kind: 'unauthorized' }],
      [429, { kind: 'temporary', detail: 'http_429' }],
      [503, { kind: 'temporary', detail: 'http_503' }],
      [422, { kind: 'definitive', detail: 'http_422' }],
    ] as const)('HTTP %i vira %o', async (status, failure) => {
      const { transport } = setup(() => ({ status, body: { error: 'x' } }));
      expect(await transport.push([anOperation({ kind: 'delete', payload: {} })])).toEqual({
        ok: false,
        error: failure,
      });
    });

    it('sem rede ou resposta fora do contrato: temporário', async () => {
      expect(await setup(() => 'network_error').transport.push([anOperation()])).toEqual({
        ok: false,
        error: { kind: 'temporary', detail: 'network' },
      });
      expect(
        await setup(() => ({ status: 200, body: { nada: true } })).transport.push([anOperation()]),
      ).toEqual({
        ok: false,
        error: { kind: 'temporary', detail: 'invalid_response' },
      });
    });
  });

  describe('pull', () => {
    it('manda o cursor, converte as linhas e devolve o próximo cursor com microssegundos', async () => {
      const { transport, requests } = setup(() => ({ status: 200, body: [ROW] }));
      const cursor = JSON.stringify({ updatedAt: '2026-12-24T11:00:00.5+00:00', id: ID });

      const result = await transport.pull('ticket', cursor, 50);

      expect(requests[0]?.url.pathname).toBe('/rest/v1/rpc/pull_tickets');
      expect(requests[0]?.body).toEqual({
        p_after_updated_at: '2026-12-24T11:00:00.5+00:00',
        p_after_id: ID,
        p_limit: 50,
      });
      expect(result).toEqual({
        ok: true,
        value: {
          records: [expect.objectContaining({ id: ID, version: 2 })],
          next: JSON.stringify({ updatedAt: '2026-12-24T12:00:00.123456+00:00', id: ID }),
        },
      });
    });

    it('sem cursor não manda posição; página vazia não tem próximo cursor', async () => {
      const { transport, requests } = setup(() => ({ status: 200, body: [] }));
      expect(await transport.pull('ticket', null, 200)).toEqual({
        ok: true,
        value: { records: [], next: null },
      });
      expect(requests[0]?.body).toEqual({ p_limit: 200 });
    });

    it('linha inválida ou erro HTTP não entram', async () => {
      expect(
        await setup(() => ({ status: 200, body: [{ ...ROW, status: 'archived' }] })).transport.pull(
          'ticket',
          null,
          10,
        ),
      ).toEqual({ ok: false, error: { kind: 'temporary', detail: 'invalid_response' } });
      expect(
        await setup(() => ({ status: 401, body: { message: 'JWT expired' } })).transport.pull(
          'ticket',
          null,
          10,
        ),
      ).toEqual({ ok: false, error: { kind: 'unauthorized' } });
    });
  });

  describe('fetch', () => {
    it('busca o chamado atual ou devolve null', async () => {
      const found = await setup(() => ({ status: 200, body: [ROW] })).transport.fetch('ticket', ID);
      expect(found).toEqual({ ok: true, value: expect.objectContaining({ id: ID, version: 2 }) });
      expect(await setup(() => ({ status: 200, body: [] })).transport.fetch('ticket', ID)).toEqual({
        ok: true,
        value: null,
      });
    });
  });
});

const TICKET_RECORD = {
  id: ID,
  title: 'Portão',
  description: null,
  location: 'Garagem',
  category: 'gates',
  urgency: 'high',
  status: 'open',
  assignedProfessionalName: null,
  resolvedAt: null,
  resolutionCostCents: null,
  resolutionNote: null,
  version: 2,
  createdAt: '2026-12-24T12:00:00.000Z',
  updatedAt: '2026-12-24T12:00:00.000Z',
  deletedAt: null,
};
