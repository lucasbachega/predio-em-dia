import { ticketFormSchema } from './schema';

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
