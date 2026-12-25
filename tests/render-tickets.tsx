import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

import { ConnectivityProvider } from '@/core/ConnectivityProvider';
import { createTicketSyncControls, TicketsProvider } from '@/features/tickets';

import { renderWithUi } from './render-ui';
import { createSyncHarness, type SyncHarness } from './support/sync';
import type { TicketsHarness } from './support/tickets';

export interface RenderTicketsOptions {
  readonly harness?: TicketsHarness;
  readonly online?: boolean;
}

// Telas de chamados com o serviço e a fila reais sobre SQLite em memória, contra um servidor
// falso: o teste vê o que o usuário veria.
export async function renderWithTickets(
  element: ReactElement,
  { harness, online = true }: RenderTicketsOptions = {},
) {
  const sync: SyncHarness =
    harness !== undefined && 'engine' in harness
      ? (harness as SyncHarness)
      : await createSyncHarness({ online, ...(harness === undefined ? {} : { tickets: harness }) });
  const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  const view = await renderWithUi(
    <QueryClientProvider client={queryClient}>
      <ConnectivityProvider monitor={sync.connectivity}>
        <TicketsProvider
          service={sync.service}
          sync={createTicketSyncControls(sync.engine)}
          changes={sync.changes}
        >
          {element}
        </TicketsProvider>
      </ConnectivityProvider>
    </QueryClientProvider>,
  );
  return { ...view, harness: sync, connectivity: sync.connectivity };
}
