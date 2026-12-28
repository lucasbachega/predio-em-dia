import { readText, type SqlRunner } from '@/modules/database';

// Cursor opaco do pull por entidade: só o transporte sabe o que tem dentro.
export async function readCursor(db: SqlRunner, entity: string): Promise<string | null> {
  const row = await db.first('SELECT cursor FROM sync_state WHERE entity = ?', [entity]);
  return row === null ? null : readText(row, 'cursor');
}

export async function writeCursor(
  transaction: SqlRunner,
  entity: string,
  cursor: string,
): Promise<void> {
  await transaction.run('INSERT OR REPLACE INTO sync_state (entity, cursor) VALUES (?, ?)', [
    entity,
    cursor,
  ]);
}
