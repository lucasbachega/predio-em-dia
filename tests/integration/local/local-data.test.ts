import { createLocalDatabase } from '@/modules/database';

import { openNodeSqlite } from '../../support/node-sqlite';
import { LOCAL_MODULES } from '../../support/tickets';

describe('banco local do app', () => {
  it('as migrações reais sobem do zero e o outro usuário não vê os dados do anterior', async () => {
    const sqlite = openNodeSqlite();
    const local = createLocalDatabase({
      connect: () => Promise.resolve(sqlite),
      modules: LOCAL_MODULES,
      now: () => 0,
    });

    const db = await local.claimFor('user-a');
    await db.run(
      `INSERT INTO tickets (id, title, location, category, urgency, status, created_at, updated_at)
       VALUES ('t', 'Lâmpada', 'Hall', 'electrical', 'low', 'open', 'x', 'x')`,
    );
    await db.run(
      "INSERT INTO outbox (op_id, entity, entity_id, kind, payload, created_at) VALUES ('o', 'ticket', 't', 'create', '{}', 0)",
    );

    await local.claimFor('user-b');

    expect(await db.all('SELECT id FROM tickets')).toEqual([]);
    expect(await db.all('SELECT seq FROM outbox')).toEqual([]);
  });
});
