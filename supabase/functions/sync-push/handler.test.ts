import assert from 'node:assert/strict';

import type { SyncPushResponse } from '../_shared/contracts/sync.ts';
import type { RpcClient, RpcResponse } from '../_shared/rpc.ts';

import { createSyncPushHandler } from './handler.ts';

const TICKET_ID = 'aaaaaaaa-0000-4000-8000-000000000001';
const OTHER_TICKET_ID = 'aaaaaaaa-0000-4000-8000-000000000002';

const row = (overrides: Record<string, unknown> = {}) => ({
  id: TICKET_ID,
  user_id: '11111111-1111-4111-8111-111111111111',
  title: 'Portão com ruído',
  description: null,
  location: 'Garagem',
  category: 'gates',
  urgency: 'high',
  status: 'open',
  assigned_professional_name: null,
  resolved_at: null,
  resolution_cost_cents: null,
  resolution_note: null,
  version: 1,
  created_at: '2026-12-24T13:00:00.123456+00:00',
  updated_at: '2026-12-24T13:00:00.123456+00:00',
  deleted_at: null,
  ...overrides,
});

const createOp = (opId: string, entityId = TICKET_ID) => ({
  opId,
  entity: 'ticket',
  entityId,
  kind: 'create',
  data: {
    title: 'Portão com ruído',
    description: null,
    location: 'Garagem',
    category: 'gates',
    urgency: 'high',
  },
});

const updateOp = (opId: string, entityId = TICKET_ID) => ({
  opId,
  entity: 'ticket',
  entityId,
  kind: 'update',
  baseVersion: 1,
  patch: { urgency: 'low' },
});

function fakeClient(responses: RpcResponse[]): RpcClient & { calls: unknown[] } {
  const calls: unknown[] = [];
  return {
    calls,
    rpc(_fn, args) {
      calls.push(args.p_op);
      const next = responses.shift();
      if (!next) throw new Error('chamada inesperada');
      return Promise.resolve(next);
    },
  };
}

function post(body: unknown, auth = true): Request {
  return new Request('http://localhost/sync-push', {
    method: 'POST',
    headers: auth ? { Authorization: 'Bearer token' } : {},
    body: JSON.stringify(body),
  });
}

async function results(response: Response): Promise<SyncPushResponse['results']> {
  const body = (await response.json()) as SyncPushResponse;
  return body.results;
}

Deno.test('sem token responde 401 sem chamar o banco', async () => {
  const handler = createSyncPushHandler({ getClient: () => null });
  const response = await handler(post({ ops: [] }, false));
  assert.equal(response.status, 401);
});

Deno.test('lote inválido responde 422', async () => {
  const client = fakeClient([]);
  const handler = createSyncPushHandler({ getClient: () => client });
  const response = await handler(post({ ops: [{ kind: 'explode' }] }));
  assert.equal(response.status, 422);
  assert.equal(client.calls.length, 0);
});

Deno.test('converte a linha do banco para o contrato em camelCase', async () => {
  const client = fakeClient([
    {
      data: { opId: '00000000-0000-4000-8000-000000000001', status: 'applied', record: row() },
      error: null,
    },
  ]);
  const handler = createSyncPushHandler({ getClient: () => client });

  const [result] = await results(
    await handler(post({ ops: [createOp('00000000-0000-4000-8000-000000000001')] })),
  );

  assert.equal(result?.status, 'applied');
  assert.ok(result?.status === 'applied');
  assert.equal(result.record.urgency, 'high');
  assert.equal(result.record.assignedProfessionalName, null);
  assert.equal('user_id' in result.record, false);
});

Deno.test('processa em ordem e trava as ops seguintes da mesma entidade', async () => {
  const client = fakeClient([
    { data: null, error: { message: 'connection reset', code: '08006' } },
    {
      data: {
        opId: '00000000-0000-4000-8000-000000000003',
        status: 'applied',
        record: row({ id: OTHER_TICKET_ID }),
      },
      error: null,
    },
  ]);
  const handler = createSyncPushHandler({ getClient: () => client });

  const ops = [
    createOp('00000000-0000-4000-8000-000000000001'),
    updateOp('00000000-0000-4000-8000-000000000002'),
    createOp('00000000-0000-4000-8000-000000000003', OTHER_TICKET_ID),
  ];
  const [first, second, third] = await results(await handler(post({ ops })));

  assert.deepEqual(first, {
    opId: '00000000-0000-4000-8000-000000000001',
    status: 'rejected',
    code: 'server_error',
    retryable: true,
  });
  assert.equal(second?.status, 'rejected');
  assert.ok(second?.status === 'rejected');
  assert.equal(second.code, 'blocked_by_previous');
  assert.equal(third?.status, 'applied');
  assert.equal(client.calls.length, 2);
});

Deno.test('violação de check vira rejeição definitiva', async () => {
  const client = fakeClient([
    { data: null, error: { message: 'violates check constraint', code: '23514' } },
  ]);
  const handler = createSyncPushHandler({ getClient: () => client });

  const [result] = await results(
    await handler(post({ ops: [createOp('00000000-0000-4000-8000-000000000001')] })),
  );

  assert.ok(result?.status === 'rejected');
  assert.equal(result.code, 'validation_failed');
  assert.equal(result.retryable, false);
});

Deno.test('token expirado no meio do lote responde 401 para o app renovar e reenviar', async () => {
  const client = fakeClient([{ data: null, error: { message: 'JWT expired', code: 'PGRST301' } }]);
  const handler = createSyncPushHandler({ getClient: () => client });

  const response = await handler(post({ ops: [createOp('00000000-0000-4000-8000-000000000001')] }));

  assert.equal(response.status, 401);
});

Deno.test('conflito devolve a versão atual convertida', async () => {
  const client = fakeClient([
    {
      data: {
        opId: '00000000-0000-4000-8000-000000000002',
        status: 'conflict',
        current: row({ version: 3 }),
      },
      error: null,
    },
  ]);
  const handler = createSyncPushHandler({ getClient: () => client });

  const [result] = await results(
    await handler(post({ ops: [updateOp('00000000-0000-4000-8000-000000000002')] })),
  );

  assert.ok(result?.status === 'conflict');
  assert.equal(result.current?.version, 3);
});
