import { centsToInput, formatCents, parseMoneyToCents } from '@/utils/money';

describe('parseMoneyToCents', () => {
  it.each([
    ['150', 15_000],
    ['150,5', 15_050],
    ['150,05', 15_005],
    ['1.500,00', 150_000],
    ['R$ 1.500,00', 150_000],
    [' 0,99 ', 99],
    ['999.999,99', 99_999_999],
  ])('%s → %i centavos', (input, cents) => {
    expect(parseMoneyToCents(input)).toBe(cents);
  });

  it.each(['', 'abc', '-10', '10,999', '1.50', '15.00', '1000.000', '1.000.000,00'])(
    'recusa "%s"',
    (input) => {
      expect(parseMoneyToCents(input)).toBeNull();
    },
  );
});

it('formata centavos em reais', () => {
  expect(formatCents(150_000)).toMatch(/^R\$\s1\.500,00$/);
  expect(centsToInput(15_050)).toBe('150,50');
});
