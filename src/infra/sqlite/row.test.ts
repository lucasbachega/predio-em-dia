import { readInt, readNullableInt, readNullableText, readText } from './row';

const row = { text: 'a', int: 2, nil: null, float: 1.5 };

describe('leitura de linhas', () => {
  it('lê valores do tipo certo', () => {
    expect(readText(row, 'text')).toBe('a');
    expect(readNullableText(row, 'nil')).toBeNull();
    expect(readNullableText(row, 'text')).toBe('a');
    expect(readInt(row, 'int')).toBe(2);
    expect(readNullableInt(row, 'nil')).toBeNull();
    expect(readNullableInt(row, 'int')).toBe(2);
  });

  it('falha com o nome da coluna quando o tipo não confere', () => {
    expect(() => readText(row, 'int')).toThrow('Coluna "int" não é texto');
    expect(() => readNullableText(row, 'int')).toThrow('"int"');
    expect(() => readInt(row, 'float')).toThrow('"float"');
    expect(() => readNullableInt(row, 'text')).toThrow('"text"');
    expect(() => readText(row, 'missing')).toThrow('"missing"');
  });
});
