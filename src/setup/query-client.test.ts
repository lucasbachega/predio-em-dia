import { createQueryClient } from './query-client';

describe('createQueryClient', () => {
  it('não pausa leituras nem escritas sem internet: os serviços decidem', () => {
    const client = createQueryClient();
    expect(client.getDefaultOptions().queries?.networkMode).toBe('always');
    expect(client.getDefaultOptions().mutations?.networkMode).toBe('always');
  });
});
