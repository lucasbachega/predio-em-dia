import { openNodeSqlite } from '@tests/support/node-sqlite';

// Garante que o adapter de testes respeita a semântica de transação da porta.
describe('adapter node:sqlite', () => {
  it('desfaz tudo quando a transação falha', async () => {
    const db = openNodeSqlite();
    await db.exec('CREATE TABLE t (a TEXT)');

    await expect(
      db.transaction(async (transaction) => {
        await transaction.run('INSERT INTO t VALUES (?)', ['x']);
        throw new Error('falhou no meio');
      }),
    ).rejects.toThrow('falhou no meio');

    expect(await db.all('SELECT a FROM t')).toEqual([]);
  });

  it('serializa transações concorrentes', async () => {
    const db = openNodeSqlite();
    await db.exec('CREATE TABLE t (a INTEGER)');

    await Promise.all(
      [1, 2, 3].map((n) =>
        db.transaction(async (transaction) => {
          await transaction.run('INSERT INTO t VALUES (?)', [n]);
          await Promise.resolve();
          return transaction.run('INSERT INTO t VALUES (?)', [n]);
        }),
      ),
    );

    expect((await db.all('SELECT a FROM t')).map((row) => row.a)).toEqual([1, 1, 2, 2, 3, 3]);
  });
});
