import { credentialsSchema } from './credentials';

describe('credentialsSchema', () => {
  it('aceita e normaliza o e-mail', () => {
    expect(credentialsSchema.parse({ email: '  sindica@predio.dev ', password: 'x' }).email).toBe(
      'sindica@predio.dev',
    );
  });

  it.each([
    [{ email: '', password: 'x' }, 'Informe o e-mail'],
    [{ email: 'sem-arroba', password: 'x' }, 'E-mail inválido'],
    [{ email: 'a@b.dev', password: '' }, 'Informe a senha'],
  ])('recusa %o', (input, message) => {
    const result = credentialsSchema.safeParse(input);
    expect(result.error?.issues[0]?.message).toBe(message);
  });
});
