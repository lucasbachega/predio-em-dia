const DATE_TIME = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatDateTime(iso: string, format: Intl.DateTimeFormat = DATE_TIME): string {
  return format.format(new Date(iso));
}

const SHORT_DATE = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });

// "agora", "há 5 min", "há 3 h", "ontem", "há 4 dias", depois a data.
export function formatRelative(
  iso: string,
  now: Date = new Date(),
  format: Intl.DateTimeFormat = SHORT_DATE,
): string {
  const minutes = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `há ${String(minutes)} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${String(hours)} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'ontem';
  if (days < 7) return `há ${String(days)} dias`;
  return format.format(new Date(iso));
}
