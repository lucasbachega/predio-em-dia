export type Result<T, E> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });

export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

// A falha de um Result vira exceção para quem espera throw (o TanStack Query marca a consulta
// ou a escrita como erro). O código original segue em `error` para virar mensagem na tela.
export class ResultError<E> extends Error {
  constructor(readonly error: E) {
    super(typeof error === 'string' ? error : 'result_error');
    this.name = 'ResultError';
  }
}

export async function unwrap<T, E>(work: Promise<Result<T, E>>): Promise<T> {
  const result = await work;
  if (!result.ok) throw new ResultError(result.error);
  return result.value;
}
