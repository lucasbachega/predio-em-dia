import { err, ok, ResultError, unwrap } from './result';

describe('unwrap', () => {
  it('devolve o valor quando deu certo', async () => {
    await expect(unwrap(Promise.resolve(ok(42)))).resolves.toBe(42);
  });

  it('lança ResultError com o código original quando falhou', async () => {
    const failure = unwrap(Promise.resolve(err('offline' as const)));
    await expect(failure).rejects.toBeInstanceOf(ResultError);
    await expect(failure).rejects.toMatchObject({ error: 'offline', message: 'offline' });
  });

  it('erro em objeto também é preservado', async () => {
    const error = { kind: 'not_found' } as const;
    await expect(unwrap(Promise.resolve(err(error)))).rejects.toMatchObject({ error });
  });
});
