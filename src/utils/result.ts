// Resultado de uma operação que pode falhar sem lançar exceção:
// `{ ok: true, value }` quando deu certo, `{ ok: false, error }` quando não.
export type Result<Value, Reason> =
  { readonly ok: true; readonly value: Value } | { readonly ok: false; readonly error: Reason };

export const success = <Value>(value: Value): Result<Value, never> => ({ ok: true, value });

export const failure = <Reason>(error: Reason): Result<never, Reason> => ({ ok: false, error });

// Erro com o motivo devolvido por um serviço (ex.: "offline"). Os hooks do TanStack Query
// precisam de uma exceção para marcar a consulta ou a escrita como erro.
export class ServiceError<Reason> extends Error {
  constructor(readonly reason: Reason) {
    super(typeof reason === 'string' ? reason : 'service_error');
    this.name = 'ServiceError';
  }
}

// Devolve o valor de um Result que deu certo, ou lança ServiceError com o motivo da falha.
export function valueOrThrow<Value, Reason>(result: Result<Value, Reason>): Value {
  if (!result.ok) throw new ServiceError(result.error);
  return result.value;
}
