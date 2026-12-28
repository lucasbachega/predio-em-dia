import type { PreferredPeriod } from './model/order';

export const PERIOD_LABEL: Readonly<Record<PreferredPeriod, string>> = {
  morning: 'Manhã',
  afternoon: 'Tarde',
};

export const PERIOD_OPTIONS = (['morning', 'afternoon'] as const).map((period) => ({
  value: period,
  label: PERIOD_LABEL[period],
}));

// "2026-12-26" é uma data de calendário, sem fuso: monta no fuso local para não mudar o dia.
function fromIsoDate(iso: string): Date {
  const [year = 0, month = 1, day = 1] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

const SHORT = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
});
const LONG = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: '2-digit',
  month: 'long',
  year: 'numeric',
});

export function formatShortDate(iso: string): string {
  return SHORT.format(fromIsoDate(iso));
}

export function formatLongDate(iso: string): string {
  return LONG.format(fromIsoDate(iso));
}

export function formatRating(rating: number, reviewsCount?: number): string {
  const value = rating.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  if (reviewsCount === undefined) return value;
  return `${value} (${String(reviewsCount)} ${reviewsCount === 1 ? 'avaliação' : 'avaliações'})`;
}
