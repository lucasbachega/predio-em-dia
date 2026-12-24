import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

import { ConnectivityProvider } from '@/core/ConnectivityProvider';
import { TicketsProvider } from '@/features/tickets';

import { createFakeConnectivity } from './fakes/auth-service';
import { renderWithUi } from './render-ui';
import { createTicketsHarness, type TicketsHarness } from './support/tickets';

export interface RenderTicketsOptions {
  readonly harness?: TicketsHarness;
  readonly online?: boolean;
}

// Telas de chamados com o serviço real sobre SQLite em memória: o teste vê o que o usuário veria.
export async function renderWithTickets(
  element: ReactElement,
  { harness, online = true }: RenderTicketsOptions = {},
) {
  const tickets = harness ?? (await createTicketsHarness());
  const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  const connectivity = createFakeConnectivity(online);
  const view = await renderWithUi(
    <QueryClientProvider client={queryClient}>
      <ConnectivityProvider monitor={connectivity}>
        <TicketsProvider service={tickets.service} changes={tickets.changes}>
          {element}
        </TicketsProvider>
      </ConnectivityProvider>
    </QueryClientProvider>,
  );
  return { ...view, harness: tickets, connectivity };
}
