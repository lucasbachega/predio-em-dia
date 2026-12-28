import type { ChangeBus } from '@/modules/core/change-bus';
import type { ConnectivityMonitor } from '@/modules/connectivity';
import type { Logger } from '@/modules/core/logger';
import { failure, success, type Result } from '@/utils/result';
import type { SqlExecutor, SqlRunner } from '@/modules/database';

import type { SyncEntityAdapter } from './adapter';
import type { OutboxStore } from './outbox-store';
import { nextRetry } from './retry-policy';
import type { SyncNotice, SyncStatus } from './status';
import { readCursor, writeCursor } from './sync-state';
import type { OperationOutcome, SyncTransport } from './transport';
import type { OutboxOperation } from './types';

export interface Timers {
  readonly setTimeout: (callback: () => void, ms: number) => unknown;
  readonly clearTimeout: (handle: unknown) => void;
}

export interface SyncEngineDependencies {
  readonly db: SqlExecutor;
  readonly outbox: OutboxStore;
  readonly transport: SyncTransport;
  readonly adapters: readonly SyncEntityAdapter[];
  readonly connectivity: ConnectivityMonitor;
  readonly changes: ChangeBus;
  // Tenta renovar a sessão depois de um 401; true se conseguiu.
  readonly refreshSession: () => Promise<boolean>;
  readonly logger: Logger;
  readonly now: () => number;
  readonly random: () => number;
  readonly timers: Timers;
  readonly batchSize?: number;
  readonly pullLimit?: number;
  readonly debounceMs?: number;
}

export type DiscardError = 'offline' | 'unavailable';
export type FlushError = 'offline' | 'failed' | 'unavailable' | 'unauthorized';

export interface SyncEngine {
  readonly start: () => Promise<void>;
  readonly stop: () => void;
  // Resolve quando a execução em andamento termina (usado antes de apagar os dados no logout).
  readonly idle: () => Promise<void>;
  readonly syncNow: (options?: { readonly pull?: boolean }) => Promise<void>;
  readonly retry: (entity: string, entityId: string) => Promise<void>;
  readonly discard: (entity: string, entityId: string) => Promise<Result<void, DiscardError>>;
  // Sobe agora as operações de uma entidade e diz se ela chegou ao servidor (ex.: antes do pedido).
  readonly flushEntity: (entity: string, entityId: string) => Promise<Result<void, FlushError>>;
  readonly getStatus: () => SyncStatus;
  readonly subscribe: (listener: () => void) => () => void;
  readonly onNotice: (listener: (notice: SyncNotice) => void) => () => void;
}

// Limite de voltas por execução: evita girar sem fim se o servidor insistir em conflito.
const MAX_ROUNDS = 20;
const MAX_PULL_PAGES = 50;

type PushOutcome = 'done' | 'unauthorized';

export function createSyncEngine(dependencies: SyncEngineDependencies): SyncEngine {
  const { db, outbox, transport, connectivity, changes, logger, now, timers } = dependencies;
  const batchSize = dependencies.batchSize ?? 25;
  const pullLimit = dependencies.pullLimit ?? 200;
  const debounceMs = dependencies.debounceMs ?? 500;
  const adapters = new Map(dependencies.adapters.map((adapter) => [adapter.entity, adapter]));

  let status: SyncStatus = { phase: 'idle', pending: 0, failed: 0 };
  let paused = false;
  let started = false;
  let stopped = false;
  let running: Promise<void> | null = null;
  let queued: { pull: boolean } | null = null;
  let wakeTimer: unknown = null;
  let debounceTimer: unknown = null;
  const statusListeners = new Set<() => void>();
  const noticeListeners = new Set<(notice: SyncNotice) => void>();
  const unsubscribers: (() => void)[] = [];

  const isStopped = () => stopped;

  const adapterFor = (entity: string): SyncEntityAdapter => {
    const adapter = adapters.get(entity);
    if (adapter === undefined) throw new Error(`Entidade sem adapter de sync: ${entity}`);
    return adapter;
  };

  async function refreshStatus(syncing: boolean): Promise<void> {
    const totals = await outbox.totals(db);
    const phase = !connectivity.isOnline()
      ? 'offline'
      : paused
        ? 'paused'
        : syncing
          ? 'syncing'
          : totals.failed > 0
            ? 'error'
            : 'idle';
    if (
      phase === status.phase &&
      totals.pending === status.pending &&
      totals.failed === status.failed
    ) {
      return;
    }
    status = { phase, ...totals };
    for (const listener of statusListeners) listener();
  }

  function notify(entities: ReadonlySet<string>, notices: readonly SyncNotice[]): void {
    for (const entity of entities) changes.emit(entity);
    for (const notice of notices) for (const listener of noticeListeners) listener(notice);
  }

  async function scheduleRetry(
    transaction: SqlRunner,
    operation: OutboxOperation,
    detail: string,
  ): Promise<void> {
    const decision = nextRetry(operation.attempts + 1, dependencies.random);
    if (decision.type === 'give_up') await outbox.fail(transaction, operation.seq, detail);
    else await outbox.reschedule(transaction, operation.seq, now() + decision.delayMs, detail);
  }

  async function applyOutcome(
    transaction: SqlRunner,
    operation: OutboxOperation,
    outcome: OperationOutcome | undefined,
    notices: SyncNotice[],
  ): Promise<void> {
    if (outcome === undefined) {
      await scheduleRetry(transaction, operation, 'missing_result');
      return;
    }
    const adapter = adapterFor(operation.entity);

    switch (outcome.status) {
      case 'applied':
      case 'duplicate': {
        const { version } = adapter.identify(outcome.record);
        await outbox.remove(transaction, operation.seq);
        await outbox.rebase(transaction, operation.entity, operation.entityId, version);
        await adapter.applyServerState(
          transaction,
          outcome.record,
          await outbox.opsFor(transaction, operation.entity, operation.entityId),
        );
        return;
      }
      case 'rejected':
        if (outcome.retryable) await scheduleRetry(transaction, operation, outcome.code);
        else await outbox.fail(transaction, operation.seq, outcome.code);
        return;
      case 'conflict': {
        const decision = adapter.resolveConflict(operation, outcome.current);
        if (decision.notice !== null) {
          notices.push({
            entity: operation.entity,
            entityId: operation.entityId,
            code: decision.notice,
          });
        }
        if (decision.type === 'discard_entity') {
          await outbox.removeAllFor(transaction, operation.entity, operation.entityId);
          if (outcome.current === null) await adapter.removeLocal(transaction, operation.entityId);
          else await adapter.applyServerState(transaction, outcome.current, []);
          return;
        }
        if (outcome.current === null) throw new Error('Conflito sem estado atual do servidor');
        const { version } = adapter.identify(outcome.current);
        if (decision.type === 'drop') await outbox.remove(transaction, operation.seq);
        else await outbox.replace(transaction, operation.seq, decision.payload);
        await outbox.rebase(transaction, operation.entity, operation.entityId, version);
        await adapter.applyServerState(
          transaction,
          outcome.current,
          await outbox.opsFor(transaction, operation.entity, operation.entityId),
        );
      }
    }
  }

  async function push(): Promise<PushOutcome> {
    let refreshed = false;
    for (let round = 0; round < MAX_ROUNDS && !stopped; round++) {
      // Escolher e marcar na mesma transação: uma edição que chegue agora não é fundida
      // numa operação cujo conteúdo já foi lido para envio (ela entra como operação nova).
      const operations = await db.transaction(async (transaction) => {
        const heads = await outbox.readyHeads(transaction, now(), batchSize);
        if (heads.length > 0) {
          await outbox.markInFlight(
            transaction,
            heads.map((operation) => operation.seq),
          );
        }
        return heads;
      });
      if (operations.length === 0) return 'done';
      await refreshStatus(true);
      const result = await transport.push(operations);
      // stop() pode ter sido chamado enquanto a requisição estava no ar (ex.: logout).
      if (isStopped()) {
        await outbox.releaseInFlight(db);
        return 'done';
      }

      if (!result.ok) {
        const failure = result.error;
        if (failure.kind === 'unauthorized') {
          await outbox.releaseInFlight(db);
          if (!refreshed && (await dependencies.refreshSession())) {
            refreshed = true;
            continue;
          }
          return 'unauthorized';
        }
        await db.transaction(async (transaction) => {
          for (const operation of operations) {
            if (failure.kind === 'definitive')
              await outbox.fail(transaction, operation.seq, failure.detail);
            else await scheduleRetry(transaction, operation, failure.detail);
          }
        });
        return 'done';
      }

      const byOpId = new Map(result.value.map((outcome) => [outcome.opId, outcome]));
      const notices: SyncNotice[] = [];
      await db.transaction(async (transaction) => {
        for (const operation of operations)
          await applyOutcome(transaction, operation, byOpId.get(operation.opId), notices);
      });
      notify(new Set(operations.map((operation) => operation.entity)), notices);
    }
    return 'done';
  }

  async function pull(): Promise<PushOutcome> {
    for (const adapter of adapters.values()) {
      for (let page = 0; page < MAX_PULL_PAGES && !stopped; page++) {
        const cursor = await readCursor(db, adapter.entity);
        const result = await transport.pull(adapter.entity, cursor, pullLimit);
        if (!result.ok) {
          if (result.error.kind === 'unauthorized') return 'unauthorized';
          logger.warn('Pull falhou; tenta de novo no próximo gatilho', result.error);
          return 'done';
        }
        const { records, next } = result.value;
        if (records.length === 0 || next === null) break;

        // A página e o cursor entram juntos; entidade com operação na fila não é tocada.
        await db.transaction(async (transaction) => {
          for (const record of records) {
            const { id } = adapter.identify(record);
            if (await outbox.hasOps(transaction, adapter.entity, id)) continue;
            await adapter.applyServerState(transaction, record, []);
          }
          await writeCursor(transaction, adapter.entity, next);
        });
        changes.emit(adapter.entity);
        if (records.length < pullLimit) break;
      }
    }
    return 'done';
  }

  async function runOnce(withPull: boolean): Promise<void> {
    if (stopped) return;
    if (!connectivity.isOnline()) {
      await refreshStatus(false);
      return;
    }
    try {
      let outcome = await push();
      if (outcome === 'done' && withPull) outcome = await pull();
      paused = outcome === 'unauthorized';
    } catch (error) {
      logger.error('Sincronização interrompida', error);
      await outbox.releaseInFlight(db);
    }
    await refreshStatus(false);
  }

  async function scheduleWake(): Promise<void> {
    if (wakeTimer !== null) timers.clearTimeout(wakeTimer);
    wakeTimer = null;
    if (stopped) return;
    const at = await outbox.nextWakeAt(db, now());
    if (at === null) return;
    wakeTimer = timers.setTimeout(
      () => {
        wakeTimer = null;
        void syncNow();
      },
      Math.max(0, at - now()),
    );
  }

  function syncNow(options: { readonly pull?: boolean } = {}): Promise<void> {
    const withPull = options.pull ?? false;
    if (running !== null) {
      queued = { pull: withPull || (queued?.pull ?? false) };
      return running;
    }
    running = (async () => {
      let next: { pull: boolean } | null = { pull: withPull };
      while (next !== null) {
        queued = null;
        await runOnce(next.pull);
        next = queued;
      }
      await scheduleWake();
    })().finally(() => {
      running = null;
    });
    return running;
  }

  function onLocalChange(): void {
    if (debounceTimer !== null) timers.clearTimeout(debounceTimer);
    debounceTimer = timers.setTimeout(() => {
      debounceTimer = null;
      void syncNow();
    }, debounceMs);
  }

  return {
    start: async () => {
      if (started) return;
      started = true;
      stopped = false;
      // Op que ficou "em voo" quando o app morreu volta para a fila (reenvio é idempotente).
      await outbox.releaseInFlight(db);
      for (const entity of adapters.keys()) {
        unsubscribers.push(changes.subscribe(entity, onLocalChange));
      }
      unsubscribers.push(
        connectivity.subscribe((online) => {
          if (online) void syncNow({ pull: true });
          else void refreshStatus(false);
        }),
      );
      await syncNow({ pull: true });
    },

    stop: () => {
      stopped = true;
      started = false;
      for (const unsubscribe of unsubscribers.splice(0)) unsubscribe();
      for (const timer of [wakeTimer, debounceTimer])
        if (timer !== null) timers.clearTimeout(timer);
      wakeTimer = null;
      debounceTimer = null;
    },

    idle: () => running ?? Promise.resolve(),

    syncNow,

    retry: async (entity, entityId) => {
      const changed = await db.transaction((transaction) =>
        outbox.retryFailed(transaction, entity, entityId),
      );
      if (changed > 0) changes.emit(entity);
      await syncNow();
    },

    discard: async (entity, entityId) => {
      if (!connectivity.isOnline()) return failure('offline');
      const result = await transport.fetch(entity, entityId);
      if (!result.ok) return failure('unavailable');
      const adapter = adapterFor(entity);
      await db.transaction(async (transaction) => {
        await outbox.removeAllFor(transaction, entity, entityId);
        if (result.value === null) await adapter.removeLocal(transaction, entityId);
        else await adapter.applyServerState(transaction, result.value, []);
      });
      changes.emit(entity);
      await refreshStatus(false);
      return success(undefined);
    },

    flushEntity: async (entity, entityId) => {
      if (!connectivity.isOnline()) return failure('offline');
      if (!(await outbox.hasOps(db, entity, entityId))) return success(undefined);
      await outbox.expedite(db, entity, entityId);
      await syncNow();
      const operations = await outbox.opsFor(db, entity, entityId);
      if (operations.length === 0) return success(undefined);
      if (paused) return failure('unauthorized');
      return failure(
        operations.some((operation) => operation.status === 'failed') ? 'failed' : 'unavailable',
      );
    },

    getStatus: () => status,
    subscribe: (listener) => {
      statusListeners.add(listener);
      return () => {
        statusListeners.delete(listener);
      };
    },
    onNotice: (listener) => {
      noticeListeners.add(listener);
      return () => {
        noticeListeners.delete(listener);
      };
    },
  };
}
