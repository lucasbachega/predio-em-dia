import { availableDates, toIsoDate } from '@/features/orders/model/dates';
import type { Professional, ProfessionalId } from '@/features/orders/model/order';
import { orderFormSchema } from '@/features/orders/model/schema';
import { normalizeForSearch, searchProfessionals } from '@/features/orders/model/search';

function pro(name: string, rating: number, reviewsCount = 10): Professional {
  return {
    id: name as ProfessionalId,
    name,
    category: 'gates',
    rating,
    reviewsCount,
    region: 'Centro',
    priceFromCents: 10_000,
    bio: null,
  };
}

describe('searchProfessionals', () => {
  const list = [
    pro('Portões Ágil', 4.5),
    pro('Serralheria Pinheiro', 4.8, 64),
    pro('Rafael Souza', 4.8, 12),
  ];

  it('sem busca, ordena por avaliação e depois por número de avaliações', () => {
    expect(searchProfessionals(list, '  ').map((p) => p.name)).toEqual([
      'Serralheria Pinheiro',
      'Rafael Souza',
      'Portões Ágil',
    ]);
  });

  it('ignora acentos e maiúsculas', () => {
    expect(searchProfessionals(list, 'AGIL').map((p) => p.name)).toEqual(['Portões Ágil']);
    expect(normalizeForSearch(' Ágil ')).toBe('agil');
  });

  it('não muda a lista original', () => {
    searchProfessionals(list, '');
    expect(list[0]?.name).toBe('Portões Ágil');
  });
});

describe('availableDates', () => {
  it('começa amanhã e atravessa o fim do mês e do ano', () => {
    const dates = availableDates(new Date(2026, 11, 30, 22, 0), 3);
    expect(dates).toEqual(['2026-12-31', '2027-01-01', '2027-01-02']);
  });

  it('por padrão oferece 14 dias', () => {
    expect(availableDates(new Date(2026, 0, 1))).toHaveLength(14);
    expect(toIsoDate(new Date(2026, 1, 3))).toBe('2026-02-03');
  });
});

describe('orderFormSchema', () => {
  it('aceita data, turno e observação vazia', () => {
    expect(
      orderFormSchema.parse({
        preferredDate: '2026-12-26',
        preferredPeriod: 'morning',
        notes: ' ',
      }),
    ).toEqual({ preferredDate: '2026-12-26', preferredPeriod: 'morning', notes: null });
  });

  it('explica o que falta', () => {
    const result = orderFormSchema.safeParse({
      preferredDate: '',
      preferredPeriod: 'night',
      notes: '',
    });
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      'Escolha uma data',
      'Escolha um turno',
    ]);
  });
});
