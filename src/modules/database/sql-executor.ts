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
