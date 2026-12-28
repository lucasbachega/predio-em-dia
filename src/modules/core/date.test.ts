import { formatDateTime, formatRelative } from './date';

it('formata data e hora no padrão brasileiro', () => {
  const utc = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  });
  expect(formatDateTime('2026-12-24T15:30:00.000Z', utc)).toBe('24/12/2026, 12:30');
});

describe('formatRelative', () => {
  const now = new Date('2026-12-24T15:00:00.000Z');
  const utc = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'UTC',
  });
  it.each([
    ['2026-12-24T14:59:40.000Z', 'agora'],
    ['2026-12-24T14:55:00.000Z', 'há 5 min'],
    ['2026-12-24T12:00:00.000Z', 'há 3 h'],
    ['2026-12-23T12:00:00.000Z', 'ontem'],
    ['2026-12-20T12:00:00.000Z', 'há 4 dias'],
    ['2026-12-01T12:00:00.000Z', '01/12'],
  ])('%s → %s', (iso, expected) => {
    expect(formatRelative(iso, now, utc)).toBe(expected);
  });
});
