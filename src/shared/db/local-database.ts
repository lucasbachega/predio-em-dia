import type { SqlExecutor, SqlRunner } from './sql-executor';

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
      await db.transaction(async (tx) => {
        const applied = await tx.first('SELECT 1 FROM _migrations WHERE id = ?', [migration.id]);
        if (applied !== null) return;
        await tx.exec(migration.sql);
        await tx.run('INSERT INTO _migrations (id, applied_at) VALUES (?, ?)', [
          migration.id,
          now(),
        ]);
      });
    }
  }

  async function clearTables(tx: SqlRunner): Promise<void> {
    for (const table of tables) await tx.run(`DELETE FROM ${table}`);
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
      await db.transaction(async (tx) => {
        const row = await tx.first('SELECT value FROM _meta WHERE key = ?', [OWNER_KEY]);
        if (row?.value === userId) return;
        await clearTables(tx);
        await tx.run('INSERT OR REPLACE INTO _meta (key, value) VALUES (?, ?)', [
          OWNER_KEY,
          userId,
        ]);
      });
      return db;
    },
    wipe: async () => {
      const db = await open();
      await db.transaction(async (tx) => {
        await clearTables(tx);
        await tx.run('DELETE FROM _meta WHERE key = ?', [OWNER_KEY]);
      });
    },
  };
}
