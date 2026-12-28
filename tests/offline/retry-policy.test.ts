import { MAX_ATTEMPTS, nextRetry } from '@/modules/offline/retry-policy';

describe('nextRetry', () => {
  it.each([
    [1, 0, 1_000],
    [1, 1, 2_000],
    [2, 0.5, 3_000],
    [4, 0, 8_000],
    [7, 1, 128_000],
  ])('tentativa %i com aleatório %f espera %i ms', (attempts, random, delayMs) => {
    expect(nextRetry(attempts, () => random)).toEqual({ type: 'retry', delayMs });
  });

  it('o atraso nunca passa de 5 minutos', () => {
    const decision = nextRetry(MAX_ATTEMPTS - 1, () => 1);
    expect(decision.type === 'retry' && decision.delayMs).toBeLessThanOrEqual(300_000);
  });

  it('desiste depois do limite de tentativas', () => {
    expect(nextRetry(MAX_ATTEMPTS, () => 0.5)).toEqual({ type: 'give_up' });
  });
});
