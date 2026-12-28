import { TicketCreateData, TicketPatch, type TicketRecord } from '@contracts/ticket.ts';

import { failure, success } from '@/utils/result';
import { applyPatch, fromRecord } from '@/features/tickets/model/sync';
import { canTransition } from '@/features/tickets/model/rules';
import type {
  OperationOutcome,
  OutboxOperation,
  SyncTransport,
  TransportFailure,
} from '@/modules/offline';

type Injected = TransportFailure | 'lose_response';

// Servidor em memória com a mesma semântica do apply_ticket_op: versão otimista,
// idempotência por op_id, transições e exclusão lógica.
export function createFakeSyncServer() {
  const tickets = new Map<string, TicketRecord>();
  const processed = new Map<string, OperationOutcome>();
  const pushes: (readonly OutboxOperation[])[] = [];
  const injected: Injected[] = [];
  let tick = 0;
  let beforeRespond: (() => Promise<void>) | null = null;
  let rewrite: ((results: OperationOutcome[]) => OperationOutcome[]) | null = null;
  const pullFailures: TransportFailure[] = [];

  const stamp = () => new Date(Date.UTC(2026, 11, 24, 15, 0, 0, ++tick)).toISOString();

  function save(record: TicketRecord): TicketRecord {
    tickets.set(record.id, record);
    return record;
  }

  function bump(current: TicketRecord, changes: Partial<TicketRecord>): TicketRecord {
    return save({ ...current, ...changes, version: current.version + 1, updatedAt: stamp() });
  }

  function apply(operation: OutboxOperation): OperationOutcome {
    const done = processed.get(operation.opId);
    if (done !== undefined) return { ...done, status: 'duplicate' } as OperationOutcome;

    const current = tickets.get(operation.entityId) ?? null;
    let record: TicketRecord;

    if (operation.kind === 'create') {
      if (current !== null) return { opId: operation.opId, status: 'conflict', current };
      const data = TicketCreateData.parse(operation.payload);
      const at = stamp();
      record = save({
        id: operation.entityId,
        ...data,
        status: 'open',
        assignedProfessionalName: null,
        resolvedAt: null,
        resolutionCostCents: null,
        resolutionNote: null,
        version: 1,
        createdAt: at,
        updatedAt: at,
        deletedAt: null,
      });
    } else {
      if (
        current === null ||
        current.version !== operation.baseVersion ||
        current.deletedAt !== null
      ) {
        return { opId: operation.opId, status: 'conflict', current };
      }
      if (operation.kind === 'delete') {
        if (current.status === 'in_progress') {
          return {
            opId: operation.opId,
            status: 'rejected',
            code: 'ticket_in_progress',
            retryable: false,
          };
        }
        record = bump(current, { deletedAt: stamp() });
      } else {
        const patch = TicketPatch.parse(operation.payload);
        if (patch.status !== undefined && !canTransition(current.status, patch.status)) {
          return {
            opId: operation.opId,
            status: 'rejected',
            code: 'invalid_transition',
            retryable: false,
          };
        }
        const next = applyPatch(fromRecord(current), patch, stamp());
        record = bump(current, { ...next, id: current.id });
      }
    }

    const outcome: OperationOutcome = { opId: operation.opId, status: 'applied', record };
    processed.set(operation.opId, outcome);
    return outcome;
  }

  const transport: SyncTransport = {
    push: async (operations) => {
      pushes.push(operations);
      const injectedFailure = injected.shift();
      if (injectedFailure !== undefined && injectedFailure !== 'lose_response') {
        return failure(injectedFailure);
      }
      let results = operations.map(apply);
      if (rewrite !== null) {
        results = rewrite(results);
        rewrite = null;
      }
      if (beforeRespond !== null) await beforeRespond();
      // O servidor aplicou, mas a resposta não chegou ao app.
      if (injectedFailure === 'lose_response') {
        return failure({ kind: 'temporary', detail: 'timeout' });
      }
      return success(results);
    },
    pull: (_entity, cursor, limit) => {
      const pullFailure = pullFailures.shift();
      if (pullFailure !== undefined) return Promise.resolve(failure(pullFailure));
      const after = cursor === null ? null : (JSON.parse(cursor) as { at: string; id: string });
      const page = [...tickets.values()]
        .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.id.localeCompare(b.id))
        .filter(
          (t) =>
            after === null ||
            t.updatedAt > after.at ||
            (t.updatedAt === after.at && t.id > after.id),
        )
        .slice(0, limit);
      const last = page.at(-1);
      return Promise.resolve(
        success({
          records: page,
          next: last === undefined ? null : JSON.stringify({ at: last.updatedAt, id: last.id }),
        }),
      );
    },
    fetch: (_entity, id) => Promise.resolve(success(tickets.get(id) ?? null)),
  };

  return {
    transport,
    tickets,
    pushes,
    fail: (...failures: Injected[]) => injected.push(...failures),
    failPull: (failure: TransportFailure) => pullFailures.push(failure),
    // Troca as respostas do próximo lote (respostas faltando, rejeições temporárias…).
    rewriteNext: (change: (results: OperationOutcome[]) => OperationOutcome[]) => {
      rewrite = change;
    },
    onBeforeRespond: (hook: (() => Promise<void>) | null) => {
      beforeRespond = hook;
    },
    // Mudanças feitas "em outro aparelho".
    editElsewhere: (id: string, changes: Partial<TicketRecord>) => {
      const current = tickets.get(id);
      if (current === undefined) throw new Error(`Sem chamado ${id} no servidor`);
      return bump(current, changes);
    },
    seed: (record: TicketRecord) => save({ ...record, updatedAt: stamp() }),
  };
}

export type FakeSyncServer = ReturnType<typeof createFakeSyncServer>;
