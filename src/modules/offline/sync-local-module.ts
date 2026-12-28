import type { LocalModule } from '@/modules/database';

export const syncLocalModule: LocalModule = {
  tables: ['outbox', 'sync_state'],
  migrations: [
    {
      id: 'sync/001_outbox',
      sql: `
CREATE TABLE outbox (
  seq             INTEGER PRIMARY KEY AUTOINCREMENT,
  op_id           TEXT NOT NULL UNIQUE,
  entity          TEXT NOT NULL,
  entity_id       TEXT NOT NULL,
  kind            TEXT NOT NULL CHECK (kind IN ('create', 'update', 'delete')),
  payload         TEXT NOT NULL,
  base_version    INTEGER,
  status          TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_flight', 'failed')),
  attempts        INTEGER NOT NULL DEFAULT 0,
  next_attempt_at INTEGER NOT NULL DEFAULT 0,
  last_error      TEXT,
  created_at      INTEGER NOT NULL
);
CREATE INDEX idx_outbox_ready ON outbox (status, next_attempt_at, seq);
CREATE INDEX idx_outbox_entity ON outbox (entity, entity_id, seq);
`,
    },
    {
      id: 'sync/002_sync_state',
      sql: 'CREATE TABLE sync_state (entity TEXT PRIMARY KEY, cursor TEXT NOT NULL);',
    },
  ],
};
