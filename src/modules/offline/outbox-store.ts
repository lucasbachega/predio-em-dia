import { compactJson, type JsonObject } from '@/modules/core/json';
import {
  readInt,
  readNullableInt,
  readNullableText,
  readText,
  type SqlRow,
  type SqlRunner,
} from '@/modules/database';

import { coalesce } from './coalesce';
import type { EntitySyncState, MergeRules, NewOp, OpKind, OpStatus, OutboxOp } from './types';

export interface OutboxStore {
  readonly enqueue: (tx: SqlRunner, op: NewOp) => Promise<void>;
  readonly cancelPendingDelete: (
    tx: SqlRunner,
    entity: string,
    entityId: string,
  ) => Promise<boolean>;
  readonly hasOps: (db: SqlRunner, entity: string, entityId: string) => Promise<boolean>;
  readonly stateOf: (db: SqlRunner, entity: string, entityId: string) => Promise<EntitySyncState>;
  readonly statesOf: (
    db: SqlRunner,
    entity: string,
  ) => Promise<ReadonlyMap<string, EntitySyncState>>;
  readonly count: (db: SqlRunner) => Promise<number>;
  readonly list: (db: SqlRunner) => Promise<readonly OutboxOp[]>;

  // Usado pelo processador da fila.
  readonly readyHeads: (db: SqlRunner, now: number, limit: number) => Promise<readonly OutboxOp[]>;
  readonly markInFlight: (db: SqlRunner, seqs: readonly number[]) => Promise<void>;
  readonly releaseInFlight: (db: SqlRunner) => Promise<void>;
  readonly remove: (tx: SqlRunner, seq: number) => Promise<void>;
  readonly removeAllFor: (tx: SqlRunner, entity: string, entityId: string) => Promise<void>;
  readonly rebase: (
    tx: SqlRunner,
    entity: string,
    entityId: string,
    version: number,
  ) => Promise<void>;
  readonly reschedule: (tx: SqlRunner, seq: number, at: number, error: string) => Promise<void>;
  readonly fail: (tx: SqlRunner, seq: number, error: string) => Promise<void>;
  readonly replace: (tx: SqlRunner, seq: number, payload: JsonObject) => Promise<void>;
  readonly retryFailed: (tx: SqlRunner, entity: string, entityId: string) => Promise<number>;
  readonly expedite: (db: SqlRunner, entity: string, entityId: string) => Promise<void>;
  readonly opsFor: (
    db: SqlRunner,
    entity: string,
    entityId: string,
  ) => Promise<readonly OutboxOp[]>;
  readonly nextWakeAt: (db: SqlRunner, now: number) => Promise<number | null>;
  readonly totals: (
    db: SqlRunner,
  ) => Promise<{ readonly pending: number; readonly failed: number }>;
  readonly failureOf: (db: SqlRunner, entity: string, entityId: string) => Promise<string | null>;
}

interface Options {
  readonly newId: () => string;
  readonly now: () => number;
  readonly rules: Readonly<Record<string, MergeRules>>;
}

const KINDS: readonly OpKind[] = ['create', 'update', 'delete'];
const STATUSES: readonly OpStatus[] = ['pending', 'in_flight', 'failed'];

function oneOf<T extends string>(values: readonly T[], value: string): T {
  const found = values.find((candidate) => candidate === value);
  if (found === undefined) throw new Error(`Valor inesperado na fila: ${value}`);
  return found;
}

function parsePayload(raw: string): JsonObject {
  const value: unknown = JSON.parse(raw);
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Payload da fila não é um objeto');
  }
  return value as JsonObject;
}

function toOp(row: SqlRow): OutboxOp {
  return {
    seq: readInt(row, 'seq'),
    opId: readText(row, 'op_id'),
    entity: readText(row, 'entity'),
    entityId: readText(row, 'entity_id'),
    kind: oneOf(KINDS, readText(row, 'kind')),
    payload: parsePayload(readText(row, 'payload')),
    baseVersion: readNullableInt(row, 'base_version'),
    status: oneOf(STATUSES, readText(row, 'status')),
    attempts: readInt(row, 'attempts'),
    nextAttemptAt: readInt(row, 'next_attempt_at'),
    lastError: readNullableText(row, 'last_error'),
    createdAt: readInt(row, 'created_at'),
  };
}

// A pior situação entre as ops da entidade é a que aparece para o usuário.
const RANK_SQL = `MAX(CASE status WHEN 'failed' THEN 3 WHEN 'in_flight' THEN 2 ELSE 1 END)`;

function stateFromRank(rank: number | null): EntitySyncState {
  if (rank === null) return 'synced';
  if (rank === 3) return 'failed';
  return rank === 2 ? 'syncing' : 'pending';
}

export function createOutboxStore({ newId, now, rules }: Options): OutboxStore {
  const rulesFor = (entity: string): MergeRules => {
    const found = rules[entity];
    if (found === undefined) throw new Error(`Entidade sem regras na fila: ${entity}`);
    return found;
  };

  return {
    enqueue: async (tx, op) => {
      const lastRow = await tx.first(
        'SELECT * FROM outbox WHERE entity = ? AND entity_id = ? ORDER BY seq DESC LIMIT 1',
        [op.entity, op.entityId],
      );
      const last = lastRow === null ? null : toOp(lastRow);
      const decision = coalesce(last, op, rulesFor(op.entity));

      if (decision.type === 'append' || last === null) {
        await tx.run(
          `INSERT INTO outbox (op_id, entity, entity_id, kind, payload, base_version, next_attempt_at, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            newId(),
            op.entity,
            op.entityId,
            op.kind,
            JSON.stringify(compactJson(op.payload)),
            op.baseVersion,
            op.notBefore ?? 0,
            now(),
          ],
        );
        return;
      }
      if (decision.type === 'cancel') {
        await tx.run('DELETE FROM outbox WHERE seq = ?', [last.seq]);
        return;
      }
      await tx.run('UPDATE outbox SET kind = ?, payload = ?, base_version = ? WHERE seq = ?', [
        decision.kind,
        JSON.stringify(decision.payload),
        decision.baseVersion,
        last.seq,
      ]);
    },

    cancelPendingDelete: async (tx, entity, entityId) => {
      const result = await tx.run(
        `DELETE FROM outbox
         WHERE seq = (SELECT MAX(seq) FROM outbox WHERE entity = ? AND entity_id = ?)
           AND kind = 'delete' AND status = 'pending' AND attempts = 0`,
        [entity, entityId],
      );
      return result.changes > 0;
    },

    hasOps: async (db, entity, entityId) =>
      (await db.first('SELECT 1 FROM outbox WHERE entity = ? AND entity_id = ? LIMIT 1', [
        entity,
        entityId,
      ])) !== null,

    stateOf: async (db, entity, entityId) => {
      const row = await db.first(
        `SELECT ${RANK_SQL} AS rank FROM outbox WHERE entity = ? AND entity_id = ?`,
        [entity, entityId],
      );
      return stateFromRank(row === null ? null : readNullableInt(row, 'rank'));
    },

    statesOf: async (db, entity) => {
      const rows = await db.all(
        `SELECT entity_id, ${RANK_SQL} AS rank FROM outbox WHERE entity = ? GROUP BY entity_id`,
        [entity],
      );
      return new Map(
        rows.map((row) => [readText(row, 'entity_id'), stateFromRank(readInt(row, 'rank'))]),
      );
    },

    count: async (db) => {
      const row = await db.first('SELECT COUNT(*) AS total FROM outbox');
      return row === null ? 0 : readInt(row, 'total');
    },

    list: async (db) => (await db.all('SELECT * FROM outbox ORDER BY seq')).map(toOp),

    // Só a op mais antiga de cada entidade pode sair: o base_version das seguintes depende do ack dela.
    readyHeads: async (db, at, limit) =>
      (
        await db.all(
          `SELECT o.* FROM outbox o
           JOIN (SELECT MIN(seq) AS seq FROM outbox GROUP BY entity, entity_id) head ON head.seq = o.seq
           WHERE o.status = 'pending' AND o.next_attempt_at <= ?
           ORDER BY o.seq LIMIT ?`,
          [at, limit],
        )
      ).map(toOp),

    markInFlight: async (db, seqs) => {
      await db.run(
        `UPDATE outbox SET status = 'in_flight', attempts = attempts + 1
         WHERE seq IN (${seqs.map(() => '?').join(', ')})`,
        seqs,
      );
    },

    // Seguro por I4: reenviar uma op que o servidor já aplicou devolve "duplicate".
    releaseInFlight: async (db) => {
      await db.run("UPDATE outbox SET status = 'pending' WHERE status = 'in_flight'");
    },

    remove: async (tx, seq) => {
      await tx.run('DELETE FROM outbox WHERE seq = ?', [seq]);
    },

    removeAllFor: async (tx, entity, entityId) => {
      await tx.run('DELETE FROM outbox WHERE entity = ? AND entity_id = ?', [entity, entityId]);
    },

    rebase: async (tx, entity, entityId, version) => {
      await tx.run(
        "UPDATE outbox SET base_version = ? WHERE entity = ? AND entity_id = ? AND kind <> 'create'",
        [version, entity, entityId],
      );
    },

    reschedule: async (tx, seq, at, error) => {
      await tx.run(
        "UPDATE outbox SET status = 'pending', next_attempt_at = ?, last_error = ? WHERE seq = ?",
        [at, error, seq],
      );
    },

    fail: async (tx, seq, error) => {
      await tx.run("UPDATE outbox SET status = 'failed', last_error = ? WHERE seq = ?", [
        error,
        seq,
      ]);
    },

    // Op reescrita depois de um conflito é outra operação: ganha op_id novo (o antigo não foi gravado).
    replace: async (tx, seq, payload) => {
      await tx.run(
        `UPDATE outbox SET op_id = ?, payload = ?, status = 'pending', attempts = 0,
           next_attempt_at = 0, last_error = NULL
         WHERE seq = ?`,
        [newId(), JSON.stringify(compactJson(payload)), seq],
      );
    },

    retryFailed: async (tx, entity, entityId) =>
      (
        await tx.run(
          `UPDATE outbox SET status = 'pending', attempts = 0, next_attempt_at = 0, last_error = NULL
           WHERE entity = ? AND entity_id = ? AND status = 'failed'`,
          [entity, entityId],
        )
      ).changes,

    // Antecipa o que estava esperando (backoff ou janela de desfazer) para sair agora.
    expedite: async (db, entity, entityId) => {
      await db.run(
        "UPDATE outbox SET next_attempt_at = 0 WHERE entity = ? AND entity_id = ? AND status = 'pending'",
        [entity, entityId],
      );
    },

    opsFor: async (db, entity, entityId) =>
      (
        await db.all('SELECT * FROM outbox WHERE entity = ? AND entity_id = ? ORDER BY seq', [
          entity,
          entityId,
        ])
      ).map(toOp),

    nextWakeAt: async (db, at) => {
      const row = await db.first(
        "SELECT MIN(next_attempt_at) AS at FROM outbox WHERE status = 'pending' AND next_attempt_at > ?",
        [at],
      );
      return row === null ? null : readNullableInt(row, 'at');
    },

    totals: async (db) => {
      const row = await db.first(
        `SELECT COUNT(*) AS total, COALESCE(SUM(CASE status WHEN 'failed' THEN 1 ELSE 0 END), 0) AS failed
         FROM outbox`,
      );
      const total = row === null ? 0 : readInt(row, 'total');
      const failed = row === null ? 0 : readInt(row, 'failed');
      return { pending: total - failed, failed };
    },

    failureOf: async (db, entity, entityId) => {
      const row = await db.first(
        `SELECT last_error FROM outbox WHERE entity = ? AND entity_id = ? AND status = 'failed'
         ORDER BY seq LIMIT 1`,
        [entity, entityId],
      );
      return row === null ? null : readNullableText(row, 'last_error');
    },
  };
}
