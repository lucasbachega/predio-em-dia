import { TIMED_OUT, withTimeout } from './timeout';

describe('withTimeout', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('devolve o valor quando a promise responde a tempo', async () => {
    await expect(withTimeout(Promise.resolve('sessão'), 1_000)).resolves.toBe('sessão');
  });

  it('devolve TIMED_OUT quando a promise demora demais', async () => {
    const result = withTimeout(new Promise(() => undefined), 1_000);
    jest.advanceTimersByTime(1_000);
    await expect(result).resolves.toBe(TIMED_OUT);
  });

  it('repassa o erro da promise', async () => {
    await expect(withTimeout(Promise.reject(new Error('falhou')), 1_000)).rejects.toThrow('falhou');
  });

  it('não deixa o timer pendurado depois de responder', async () => {
    await withTimeout(Promise.resolve(1), 1_000);
    expect(jest.getTimerCount()).toBe(0);
  });
});
