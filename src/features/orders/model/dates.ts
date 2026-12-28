export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${String(date.getFullYear())}-${month}-${day}`;
}

// A partir de amanhã no fuso do aparelho: nunca cai no passado para o banco, que compara em UTC.
export function availableDates(today: Date, count = 14): string[] {
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + index + 1);
    return toIsoDate(date);
  });
}
