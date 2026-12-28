import { coalesce } from '@/modules/offline/coalesce';
import type { OutboxOperation } from '@/modules/offline/types';

const rules = { createKeys: new Set(['title', 'location']) };

function last(overrides: Partial<OutboxOperation> & Pick<OutboxOperation, 'kind'>) {
  return { payload: {}, baseVersion: null, status: 'pending' as const, attempts: 0, ...overrides };
}

describe('coalesce', () => {
  it('sem operação anterior, entra no fim da fila', () => {
    expect(coalesce(null, { kind: 'create', payload: { title: 'a' } }, rules)).toEqual({
      type: 'append',
    });
  });

  it('create + update com campos do create vira um create só', () => {
    const decision = coalesce(
      last({ kind: 'create', payload: { title: 'a', location: 'x' } }),
      { kind: 'update', payload: { title: 'b', location: undefined } },
      rules,
    );
    expect(decision).toEqual({
      type: 'replace',
      kind: 'create',
      payload: { title: 'b', location: 'x' },
      baseVersion: null,
    });
  });

  it('create + update com campo que o create não aceita entra no fim da fila', () => {
    expect(
      coalesce(
        last({ kind: 'create' }),
        { kind: 'update', payload: { status: 'resolved' } },
        rules,
      ),
    ).toEqual({ type: 'append' });
  });

  it('create + delete cancela as duas', () => {
    expect(coalesce(last({ kind: 'create' }), { kind: 'delete', payload: {} }, rules)).toEqual({
      type: 'cancel',
    });
  });

  it('update + update funde os patches e mantém o base_version do primeiro', () => {
    const decision = coalesce(
      last({ kind: 'update', payload: { title: 'a', status: 'resolved' }, baseVersion: 3 }),
      { kind: 'update', payload: { title: 'b' } },
      rules,
    );
    expect(decision).toEqual({
      type: 'replace',
      kind: 'update',
      payload: { title: 'b', status: 'resolved' },
      baseVersion: 3,
    });
  });

  it('update + delete entra no fim da fila (o desfazer não perde a edição)', () => {
    expect(
      coalesce(last({ kind: 'update', baseVersion: 2 }), { kind: 'delete', payload: {} }, rules),
    ).toEqual({ type: 'append' });
  });

  it.each([
    ['in_flight', 0],
    ['failed', 1],
    ['pending', 1],
  ] as const)('não funde com operação %s que já teve %i tentativa(s)', (status, attempts) => {
    expect(
      coalesce(
        last({ kind: 'update', status, attempts }),
        { kind: 'update', payload: { title: 'b' } },
        rules,
      ),
    ).toEqual({ type: 'append' });
  });

  it.each([
    ['delete', 'update'],
    ['delete', 'delete'],
    ['create', 'create'],
    ['update', 'create'],
  ] as const)('%s seguido de %s é erro de programação', (previous, next) => {
    expect(() => coalesce(last({ kind: previous }), { kind: next, payload: {} }, rules)).toThrow(
      `"${next}" não pode seguir "${previous}"`,
    );
  });
});
