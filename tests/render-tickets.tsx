import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

import { bindOnlineManager } from '@/lib/network';
import { UserSessionProvider } from '@/setup/SignedInGate';

import { renderWithUi } from './render-ui';
import { createTestQueryClient } from './support/query-client';
import { createSyncHarness, type SyncHarness } from './support/sync';
import type { TicketsHarness } from './support/tickets';

export interface RenderTicketsOptions {
  readonly harness?: TicketsHarness;
  readonly online?: boolean;
}

// Telas logadas com a sessão real (SQLite em memória, fila e pedidos) contra servidores falsos:
// o teste vê o que o usuário veria.
export async function renderWithTickets(
  element: ReactElement,
  { harness, online = true }: RenderTicketsOptions = {},
) {
  const sync: SyncHarness =
    harness !== undefined && 'engine' in harness
      ? (harness as SyncHarness)
      : await createSyncHarness({ online, ...(harness === undefined ? {} : { tickets: harness }) });
  bindOnlineManager(sync.connectivity);
  const view = await renderWithUi(
    <QueryClientProvider client={createTestQueryClient()}>
      <UserSessionProvider session={sync.session}>{element}</UserSessionProvider>
    </QueryClientProvider>,
  );
  return { ...view, harness: sync, connectivity: sync.connectivity, fakeOrders: sync.fakeOrders };
}
