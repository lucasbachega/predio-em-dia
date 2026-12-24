import { formatDateTime } from './date';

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
