export const MAX_ATTEMPTS = 8;
const BASE_DELAY_MS = 2_000;
const MAX_DELAY_MS = 5 * 60_000;

export type RetryDecision =
  { readonly type: 'retry'; readonly delayMs: number } | { readonly type: 'give_up' };

// Backoff exponencial com jitter: metade fixa (nunca reenvia na hora) e metade aleatória
// (aparelhos que voltaram juntos não batem no servidor ao mesmo tempo).
export function nextRetry(attempts: number, random: () => number): RetryDecision {
  if (attempts >= MAX_ATTEMPTS) return { type: 'give_up' };
  const window = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** Math.max(0, attempts - 1));
  return { type: 'retry', delayMs: Math.round(window / 2 + random() * (window / 2)) };
}
