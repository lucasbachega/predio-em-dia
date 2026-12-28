import type { SqlRow } from './sql-executor';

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
