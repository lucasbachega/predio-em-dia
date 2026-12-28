import { resolutionFormSchema, ticketFormSchema } from '@/features/tickets/model/schema';

const valid = {
  title: 'Portão com ruído',
  description: '',
  location: 'Portão da garagem',
  category: 'gates',
  urgency: 'high',
};

describe('ticketFormSchema', () => {
  it('aceita um chamado válido e converte descrição vazia em null', () => {
    const result = ticketFormSchema.parse(valid);
    expect(result.description).toBeNull();
  });

  it('mantém a descrição preenchida', () => {
    expect(
      ticketFormSchema.parse({ ...valid, description: ' Motor faz barulho ' }).description,
    ).toBe('Motor faz barulho');
  });

  it('remove espaços nas pontas', () => {
    expect(ticketFormSchema.parse({ ...valid, title: '  Portão  ' }).title).toBe('Portão');
  });

  it.each([
    ['title', 'ab', 'Use pelo menos 3 caracteres'],
    ['location', '   ', 'Informe o local'],
    ['category', 'elevator', 'Escolha uma categoria'],
    ['urgency', 'urgent', 'Escolha a urgência'],
  ])('rejeita %s inválido', (field, value, message) => {
    const result = ticketFormSchema.safeParse({ ...valid, [field]: value });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(message);
  });
});

describe('resolutionFormSchema', () => {
  it('aceita custo e observação vazios', () => {
    expect(resolutionFormSchema.parse({ cost: ' ', note: '' })).toEqual({
      costCents: null,
      note: null,
    });
  });

  it('converte o custo digitado em centavos', () => {
    expect(resolutionFormSchema.parse({ cost: '1.250,5', note: ' Troca do motor ' })).toEqual({
      costCents: 125_050,
      note: 'Troca do motor',
    });
  });

  it('aponta o erro no campo de custo', () => {
    const result = resolutionFormSchema.safeParse({ cost: '12,345', note: '' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({
      path: ['cost'],
      message: 'Use um valor como 150,00 (até R$ 999.999,99)',
    });
  });
});
