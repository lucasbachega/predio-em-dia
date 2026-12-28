import { initials } from './initials';

describe('initials', () => {
  it('usa a primeira letra das duas primeiras palavras', () => {
    expect(initials('Carlos Encanador Silva')).toBe('CE');
  });

  it('pula palavras curtas como "da"', () => {
    expect(initials('Maria da Silva')).toBe('MS');
  });

  it('respeita o limite de letras', () => {
    expect(initials('lucas@email.com', 1)).toBe('L');
  });

  it('nome só com palavras curtas ainda gera iniciais', () => {
    expect(initials('Zé Lu')).toBe('ZL');
  });

  it('texto vazio vira "?"', () => {
    expect(initials('   ')).toBe('?');
  });
});
