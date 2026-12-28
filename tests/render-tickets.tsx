import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

import { OrdersProvider } from '@/features/orders';
import { TicketsProvider } from '@/features/tickets';

import { bindOnlineManager } from '@/modules/connectivity';

import { renderWithUi } from './render-ui';
import { createSyncHarness, userServicesFor, type SyncHarness } from './support/sync';
import type { TicketsHarness } from './support/tickets';
import { createTestQueryClient } from './support/query-client';

export interface RenderTicketsOptions {
  readonly harness?: TicketsHarness;
  readonly online?: boolean;
  // Serviços já montados (ex.: para criar um pedido antes de abrir a tela).
  readonly user?: ReturnType<typeof userServicesFor>;
}

// Telas de chamados com o serviço e a fila reais sobre SQLite em memória, contra um servidor
// falso: o teste vê o que o usuário veria.
export async function renderWithTickets(
  element: ReactElement,
  { harness, online = true, user }: RenderTicketsOptions = {},
) {
  const sync: SyncHarness =
    harness !== undefined && 'engine' in harness
      ? (harness as SyncHarness)
      : await createSyncHarness({ online, ...(harness === undefined ? {} : { tickets: harness }) });
  const { services, fakeOrders } = user ?? userServicesFor(sync);
  bindOnlineManager(sync.connectivity);
  const queryClient = createTestQueryClient();
  const view = await renderWithUi(
    <QueryClientProvider client={queryClient}>
      <TicketsProvider
        service={services.tickets}
        sync={services.ticketSync}
        changes={services.changes}
      >
        <OrdersProvider service={services.orders}>{element}</OrdersProvider>
      </TicketsProvider>
    </QueryClientProvider>,
  );
  return { ...view, harness: sync, connectivity: sync.connectivity, fakeOrders };
}
