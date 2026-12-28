import { aTicket } from '@tests/factories/ticket';

import {
  canDelete,
  canRequestProfessional,
  canTransition,
  compareForOpenList,
  compareForStatus,
} from '@/features/tickets/model/rules';

describe('canTransition', () => {
  it.each([
    ['open', 'resolved', true],
    ['in_progress', 'resolved', true],
    ['resolved', 'open', true],
    ['open', 'in_progress', false],
    ['resolved', 'in_progress', false],
    ['in_progress', 'open', false],
    ['open', 'open', false],
  ] as const)('%s → %s = %s', (from, to, expected) => {
    expect(canTransition(from, to)).toBe(expected);
  });
});

describe('canRequestProfessional', () => {
  it('permite para chamado aberto e online', () => {
    expect(canRequestProfessional(aTicket(), true)).toBe(true);
  });

  it('bloqueia offline', () => {
    expect(canRequestProfessional(aTicket(), false)).toBe(false);
  });

  it('bloqueia chamado que não está aberto', () => {
    expect(canRequestProfessional(aTicket({ status: 'in_progress' }), true)).toBe(false);
    expect(canRequestProfessional(aTicket({ status: 'resolved' }), true)).toBe(false);
  });

  it('bloqueia chamado excluído', () => {
    expect(canRequestProfessional(aTicket({ deletedAt: '2026-12-21T10:00:00.000Z' }), true)).toBe(
      false,
    );
  });
});

describe('canDelete', () => {
  it('bloqueia chamado em andamento', () => {
    expect(canDelete(aTicket({ status: 'in_progress' }))).toBe(false);
  });

  it('permite aberto e resolvido', () => {
    expect(canDelete(aTicket({ status: 'open' }))).toBe(true);
    expect(canDelete(aTicket({ status: 'resolved' }))).toBe(true);
  });

  it('bloqueia chamado já excluído', () => {
    expect(canDelete(aTicket({ deletedAt: '2026-12-21T10:00:00.000Z' }))).toBe(false);
  });
});

describe('compareForOpenList', () => {
  it('ordena por urgência e depois do mais recente para o mais antigo', () => {
    const lowOld = aTicket({ urgency: 'low', createdAt: '2026-12-01T00:00:00.000Z' });
    const highOld = aTicket({ urgency: 'high', createdAt: '2026-12-01T00:00:00.000Z' });
    const highNew = aTicket({ urgency: 'high', createdAt: '2026-12-10T00:00:00.000Z' });
    const medium = aTicket({ urgency: 'medium' });

    const sorted = [lowOld, medium, highOld, highNew].sort(compareForOpenList);

    expect(sorted).toEqual([highNew, highOld, medium, lowOld]);
  });
});

describe('compareForStatus', () => {
  it('abertos e em andamento seguem a urgência', () => {
    expect(compareForStatus('open')).toBe(compareForOpenList);
    expect(compareForStatus('in_progress')).toBe(compareForOpenList);
  });

  it('resolvidos: o resolvido mais recente primeiro', () => {
    const older = aTicket({ resolvedAt: '2026-12-01T00:00:00.000Z' });
    const newer = aTicket({ resolvedAt: '2026-12-10T00:00:00.000Z' });
    const noDate = aTicket({ resolvedAt: null, updatedAt: '2026-12-05T00:00:00.000Z' });
    expect([older, noDate, newer].sort(compareForStatus('resolved'))).toEqual([
      newer,
      noDate,
      older,
    ]);
  });
});
