export type SqlValue = string | number | null;
export type SqlParams = readonly SqlValue[];
export type SqlRow = Readonly<Record<string, unknown>>;

export interface SqlRunner {
  readonly run: (sql: string, params?: SqlParams) => Promise<{ readonly changes: number }>;
  readonly all: (sql: string, params?: SqlParams) => Promise<readonly SqlRow[]>;
  readonly first: (sql: string, params?: SqlParams) => Promise<SqlRow | null>;
  readonly exec: (sql: string) => Promise<void>;
}

// Toda escrita que precisa ser atômica (ex.: chamado + operação na fila) passa por transaction.
export interface SqlExecutor extends SqlRunner {
  readonly transaction: <T>(work: (transaction: SqlRunner) => Promise<T>) => Promise<T>;
}

function fail(key: string, expected: string): never {
  throw new Error(`Coluna "${key}" não é ${expected}`);
}

export function readText(row: SqlRow, key: string): string {
  const value = row[key];
  return typeof value === 'string' ? value : fail(key, 'texto');
}

export function readNullableText(row: SqlRow, key: string): string | null {
  const value = row[key];
  if (value === null) return null;
  return typeof value === 'string' ? value : fail(key, 'texto ou nulo');
}

export function readInt(row: SqlRow, key: string): number {
  const value = row[key];
  return typeof value === 'number' && Number.isInteger(value) ? value : fail(key, 'inteiro');
}

export function readNullableInt(row: SqlRow, key: string): number | null {
  const value = row[key];
  if (value === null) return null;
  return typeof value === 'number' && Number.isInteger(value)
    ? value
    : fail(key, 'inteiro ou nulo');
}

export interface LocalMigration {
  readonly id: string;
  readonly sql: string;
}

// Cada módulo (sync, tickets…) declara as próprias tabelas; o banco só as orquestra.
export interface LocalModule {
  readonly migrations: readonly LocalMigration[];
  readonly tables: readonly string[];
}

export interface LocalDatabase {
  readonly open: () => Promise<SqlExecutor>;
  readonly claimFor: (userId: string) => Promise<SqlExecutor>;
  readonly wipe: () => Promise<void>;
}

interface Options {
  readonly connect: () => Promise<SqlExecutor>;
  readonly modules: readonly LocalModule[];
  readonly now: () => number;
}

const BOOTSTRAP_SQL = `
CREATE TABLE IF NOT EXISTS _migrations (id TEXT PRIMARY KEY, applied_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS _meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`;

const OWNER_KEY = 'owner_user_id';

export function createLocalDatabase({ connect, modules, now }: Options): LocalDatabase {
  let opening: Promise<SqlExecutor> | null = null;
  const tables = modules.flatMap((module) => module.tables);

  async function migrate(db: SqlExecutor): Promise<void> {
    await db.exec(BOOTSTRAP_SQL);
    for (const migration of modules.flatMap((module) => module.migrations)) {
      await db.transaction(async (transaction) => {
        const applied = await transaction.first('SELECT 1 FROM _migrations WHERE id = ?', [
          migration.id,
        ]);
        if (applied !== null) return;
        await transaction.exec(migration.sql);
        await transaction.run('INSERT INTO _migrations (id, applied_at) VALUES (?, ?)', [
          migration.id,
          now(),
        ]);
      });
    }
  }

  async function clearTables(transaction: SqlRunner): Promise<void> {
    for (const table of tables) await transaction.run(`DELETE FROM ${table}`);
  }

  const open = (): Promise<SqlExecutor> => {
    opening ??= connect().then(async (db) => {
      await migrate(db);
      return db;
    });
    // Se abrir falhar, a próxima chamada tenta de novo em vez de repetir o erro para sempre.
    opening.catch(() => {
      opening = null;
    });
    return opening;
  };

  return {
    open,
    claimFor: async (userId) => {
      const db = await open();
      await db.transaction(async (transaction) => {
        const row = await transaction.first('SELECT value FROM _meta WHERE key = ?', [OWNER_KEY]);
        if (row?.value === userId) return;
        await clearTables(transaction);
        await transaction.run('INSERT OR REPLACE INTO _meta (key, value) VALUES (?, ?)', [
          OWNER_KEY,
          userId,
        ]);
      });
      return db;
    },
    wipe: async () => {
      const db = await open();
      await db.transaction(async (transaction) => {
        await clearTables(transaction);
        await transaction.run('DELETE FROM _meta WHERE key = ?', [OWNER_KEY]);
      });
    },
  };
}
