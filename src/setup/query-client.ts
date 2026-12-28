import { QueryClient } from '@tanstack/react-query';

// networkMode "always": os dados dos chamados são locais e os serviços já respondem "offline"
// quando a rede faz falta. Sem isso, o TanStack pausaria leituras e escritas sem internet.
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: 1, staleTime: 30_000, networkMode: 'always' },
      mutations: { networkMode: 'always' },
    },
  });
}
