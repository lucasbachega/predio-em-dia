import { failure, ServiceError, success, valueOrThrow } from './result';

describe('valueOrThrow', () => {
  it('devolve o valor quando deu certo', () => {
    expect(valueOrThrow(success(42))).toBe(42);
  });

  it('lança ServiceError com o motivo da falha', () => {
    expect(() => valueOrThrow(failure('offline'))).toThrow(ServiceError);
    expect(() => valueOrThrow(failure('offline'))).toThrow('offline');
  });

  it('motivo em objeto também é preservado', () => {
    const reason = { kind: 'not_found' } as const;
    try {
      valueOrThrow(failure(reason));
    } catch (error) {
      expect(error).toBeInstanceOf(ServiceError);
      expect((error as ServiceError<typeof reason>).reason).toBe(reason);
    }
  });
});
