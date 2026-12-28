export const TIMED_OUT = Symbol('timed-out');

// Espera a promise por até `milliseconds`. Se ela não responder a tempo, devolve TIMED_OUT
// (a promise original continua rodando; só paramos de esperar por ela).
export function withTimeout<Value>(
  promise: Promise<Value>,
  milliseconds: number,
): Promise<Value | typeof TIMED_OUT> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<typeof TIMED_OUT>((resolve) => {
    timer = setTimeout(() => {
      resolve(TIMED_OUT);
    }, milliseconds);
  });
  return Promise.race([promise, timeout]).finally(() => {
    clearTimeout(timer);
  });
}
