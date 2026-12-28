import { createChangeBus } from '@/modules/core/change-bus';
import {
  createTicketService,
  type TicketService,
} from '@/features/tickets/services/ticket-service';
import { TICKET_CREATE_KEYS, TICKET_ENTITY } from '@/features/tickets/services/ticket-sync';
import { createSqliteTicketRepository } from '@/features/tickets/data/sqlite-ticket-repository';
import { ticketsLocalModule } from '@/features/tickets/data/local-module';
import { createLocalDatabase, type SqlExecutor } from '@/modules/database';
import { createOutboxStore, syncLocalModule, type OutboxStore } from '@/modules/offline';

import { openNodeSqlite } from './node-sqlite';

export const LOCAL_MODULES = [syncLocalModule, ticketsLocalModule];

export interface TicketsHarness {
  readonly db: SqlExecutor;
  readonly service: TicketService;
  readonly outbox: OutboxStore;
  readonly changes: ReturnType<typeof createChangeBus>;
  readonly clock: { now: Date };
  readonly newId: () => string;
  readonly rebuild: () => TicketService;
}

// Serviço real sobre SQLite real (em memória), com ids e relógio previsíveis.
export async function createTicketsHarness(): Promise<TicketsHarness> {
  const db = await createLocalDatabase({
    connect: () => Promise.resolve(openNodeSqlite()),
    modules: LOCAL_MODULES,
    now: () => 0,
  }).open();

  let sequence = 0;
  const nextUuid = () => `00000000-0000-4000-8000-${(++sequence).toString(16).padStart(12, '0')}`;
  const clock = { now: new Date('2026-12-24T12:00:00.000Z') };
  const outbox = createOutboxStore({
    newId: nextUuid,
    now: () => clock.now.getTime(),
    rules: { [TICKET_ENTITY]: { createKeys: TICKET_CREATE_KEYS } },
  });
  const changes = createChangeBus();
  const build = () =>
    createTicketService({
      db,
      repository: createSqliteTicketRepository(),
      outbox,
      changes,
      newId: nextUuid,
      now: () => clock.now,
    });

  return { db, service: build(), outbox, changes, clock, newId: nextUuid, rebuild: build };
}

export const TICKET_FORM = {
  title: 'Portão da garagem travando',
  description: null,
  location: 'Garagem',
  category: 'gates',
  urgency: 'high',
} as const;

export function createManualTimers() {
  let nextHandle = 0;
  const pending = new Map<number, { readonly callback: () => void; readonly ms: number }>();
  return {
    timers: {
      setTimeout: (callback: () => void, ms: number) => {
        pending.set(++nextHandle, { callback, ms });
        return nextHandle;
      },
      clearTimeout: (handle: unknown) => {
        pending.delete(handle as number);
      },
    },
    scheduled: () => [...pending.values()].map((timer) => timer.ms),
    runAll: () => {
      const due = [...pending.values()];
      pending.clear();
      for (const timer of due) timer.callback();
    },
  };
}
