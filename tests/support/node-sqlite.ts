import { DatabaseSync } from 'node:sqlite';

import type { SqlExecutor, SqlRow, SqlRunner } from '@/modules/database';

// Mesmo SQLite do aparelho, rodando no Node: os testes de integração usam SQL e migrações reais.
export function openNodeSqlite(): SqlExecutor & { readonly close: () => void } {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');

  const runner: SqlRunner = {
    run: (sql, params = []) =>
      Promise.resolve({ changes: Number(db.prepare(sql).run(...params).changes) }),
    all: (sql, params = []) => Promise.resolve(db.prepare(sql).all(...params) as SqlRow[]),
    first: (sql, params = []) =>
      Promise.resolve((db.prepare(sql).get(...params) as SqlRow | undefined) ?? null),
    exec: (sql) => {
      db.exec(sql);
      return Promise.resolve();
    },
  };

  let queue: Promise<unknown> = Promise.resolve();

  return {
    ...runner,
    transaction: <T>(work: (transaction: SqlRunner) => Promise<T>) => {
      const next = queue.then(async () => {
        db.exec('BEGIN IMMEDIATE');
        try {
          const value = await work(runner);
          db.exec('COMMIT');
          return value;
        } catch (error) {
          db.exec('ROLLBACK');
          throw error;
        }
      });
      queue = next.catch(() => undefined);
      return next;
    },
    close: () => {
      db.close();
    },
  };
}
