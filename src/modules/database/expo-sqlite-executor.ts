import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import type { SqlExecutor, SqlRow, SqlRunner } from './sql-executor';

function runnerOf(db: SQLiteDatabase): SqlRunner {
  return {
    run: async (sql, params = []) => {
      const result = await db.runAsync(sql, [...params]);
      return { changes: result.changes };
    },
    all: (sql, params = []) => db.getAllAsync<SqlRow>(sql, [...params]),
    first: (sql, params = []) => db.getFirstAsync<SqlRow>(sql, [...params]),
    exec: (sql) => db.execAsync(sql),
  };
}

export async function openExpoSqlite(name: string): Promise<SqlExecutor> {
  const db = await openDatabaseAsync(name);
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  return {
    ...runnerOf(db),
    // withTransactionAsync não isola outras consultas que rodem no meio; a exclusiva isola.
    transaction: async <T>(work: (transaction: SqlRunner) => Promise<T>) => {
      const box: { outcome?: { readonly value: T } } = {};
      await db.withExclusiveTransactionAsync(async (txn) => {
        box.outcome = { value: await work(runnerOf(txn)) };
      });
      if (box.outcome === undefined) throw new Error('Transação terminou sem resultado');
      return box.outcome.value;
    },
  };
}
