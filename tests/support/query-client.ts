import type { QueryClient } from '@tanstack/react-query';

import { createQueryClient } from '@/setup/query-client';

// Mesmas regras do app (networkMode "always"), sem o timer de coleta que seguraria o Jest.
export function createTestQueryClient(): QueryClient {
  const client = createQueryClient();
  const defaults = client.getDefaultOptions();
  client.setDefaultOptions({
    queries: { ...defaults.queries, gcTime: Infinity },
    mutations: { ...defaults.mutations, gcTime: Infinity },
  });
  return client;
}
