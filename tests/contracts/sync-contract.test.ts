import { OpResult, SyncPushRequest, MAX_OPS_PER_PUSH } from '@contracts/sync.ts';

const createOperation = (index: number) => ({
  opId: `0b8f7a8e-5a0e-4c64-9c55-${String(index).padStart(12, '0')}`,
  entity: 'ticket',
  entityId: '6f1c2b0e-6d3a-4a4e-9a8e-2f1d6c7b8a90',
  kind: 'create',
  data: {
    title: 'Lâmpada queimada',
    description: null,
    location: 'Garagem',
    category: 'electrical',
    urgency: 'low',
  },
});

describe('contrato compartilhado de sync (visto pelo app)', () => {
  it('aceita um lote válido', () => {
    expect(SyncPushRequest.safeParse({ ops: [createOperation(1)] }).success).toBe(true);
  });

  it(`recusa lotes vazios ou com mais de ${MAX_OPS_PER_PUSH} operações`, () => {
    expect(SyncPushRequest.safeParse({ ops: [] }).success).toBe(false);
    const tooMany = Array.from({ length: MAX_OPS_PER_PUSH + 1 }, (_, i) => createOperation(i));
    expect(SyncPushRequest.safeParse({ ops: tooMany }).success).toBe(false);
  });

  it('recusa patch vazio e status em andamento vindo do app', () => {
    const update = { ...createOperation(2), kind: 'update', baseVersion: 1 };
    expect(SyncPushRequest.safeParse({ ops: [{ ...update, patch: {} }] }).success).toBe(false);
    expect(
      SyncPushRequest.safeParse({ ops: [{ ...update, patch: { status: 'in_progress' } }] }).success,
    ).toBe(false);
  });

  it('interpreta uma rejeição do servidor', () => {
    const result = OpResult.parse({
      opId: '0b8f7a8e-5a0e-4c64-9c55-000000000001',
      status: 'rejected',
      code: 'blocked_by_previous',
      retryable: true,
    });
    expect(result.status).toBe('rejected');
  });
});
