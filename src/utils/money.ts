const MONEY = /^(?:R\$\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/;
const MAX_CENTS = 99_999_999;

// Aceita o jeito que o síndico digita: "150", "150,5", "1.500,00" ou "R$ 1.500,00".
export function parseMoneyToCents(input: string): number | null {
  const match = MONEY.exec(input.trim());
  if (match === null) return null;
  const [, whole = '', fraction = ''] = match;
  const cents = Number(whole.replaceAll('.', '')) * 100 + Number(fraction.padEnd(2, '0'));
  return cents <= MAX_CENTS ? cents : null;
}

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatCents(cents: number): string {
  return BRL.format(cents / 100);
}

export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace('.', ',');
}
