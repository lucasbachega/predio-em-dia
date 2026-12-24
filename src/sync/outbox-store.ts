import { compactJson, type JsonObject } from '@/core/json';
import {
  readInt,
  readNullableInt,
  readNullableText,
  readText,
  type SqlRow,
  type SqlRunner,
} from '@/infra/sqlite';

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

const STATE_BY_RANK: Readonly<Record<number, EntitySyncState>> = {
  1: 'pending',
  2: 'syncing',
  3: 'failed',
};

// A pior situação entre as ops da entidade é a que aparece para o usuário.
const RANK_SQL = `MAX(CASE status WHEN 'failed' THEN 3 WHEN 'in_flight' THEN 2 ELSE 1 END)`;

function stateFromRank(rank: number | null): EntitySyncState {
  return rank === null ? 'synced' : (STATE_BY_RANK[rank] ?? 'pending');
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
  };
}
