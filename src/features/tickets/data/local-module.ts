import type { LocalModule } from '@/modules/database';

export const ticketsLocalModule: LocalModule = {
  tables: ['tickets'],
  migrations: [
    {
      id: 'tickets/001_tickets',
      sql: `
CREATE TABLE tickets (
  id                         TEXT PRIMARY KEY,
  title                      TEXT NOT NULL,
  description                TEXT,
  location                   TEXT NOT NULL,
  category                   TEXT NOT NULL,
  urgency                    TEXT NOT NULL,
  status                     TEXT NOT NULL,
  assigned_professional_name TEXT,
  resolved_at                TEXT,
  resolution_cost_cents      INTEGER,
  resolution_note            TEXT,
  created_at                 TEXT NOT NULL,
  updated_at                 TEXT NOT NULL,
  deleted_at                 TEXT,
  server_version             INTEGER
);
CREATE INDEX idx_tickets_active ON tickets (deleted_at, status);
`,
    },
  ],
};
