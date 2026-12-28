import { TicketCategory, TicketStatus, TicketUrgency } from '@contracts/ticket.ts';
import {
  readNullableInt,
  readNullableText,
  readText,
  type LocalModule,
  type SqlRow,
  type SqlRunner,
  type SqlValue,
} from '@/lib/database';

import type { Ticket, TicketId } from '../model/ticket';

// A tabela de chamados no SQLite do celular: migração, leitura e escrita. Quem decide o que gravar
// é o service.ts (escritas do síndico) e o sync.ts (estado que veio do servidor).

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

export interface StoredTicket {
  readonly ticket: Ticket;
  // Versão do servidor que a linha local reflete; nula enquanto o chamado nunca sincronizou.
  readonly serverVersion: number | null;
}

function toTicket(row: SqlRow): Ticket {
  return {
    id: readText(row, 'id') as TicketId,
    title: readText(row, 'title'),
    description: readNullableText(row, 'description'),
    location: readText(row, 'location'),
    category: TicketCategory.parse(readText(row, 'category')),
    urgency: TicketUrgency.parse(readText(row, 'urgency')),
    status: TicketStatus.parse(readText(row, 'status')),
    assignedProfessionalName: readNullableText(row, 'assigned_professional_name'),
    resolvedAt: readNullableText(row, 'resolved_at'),
    resolutionCostCents: readNullableInt(row, 'resolution_cost_cents'),
    resolutionNote: readNullableText(row, 'resolution_note'),
    createdAt: readText(row, 'created_at'),
    updatedAt: readText(row, 'updated_at'),
    deletedAt: readNullableText(row, 'deleted_at'),
  };
}

const COLUMNS = [
  'title',
  'description',
  'location',
  'category',
  'urgency',
  'status',
  'assigned_professional_name',
  'resolved_at',
  'resolution_cost_cents',
  'resolution_note',
  'created_at',
  'updated_at',
  'deleted_at',
] as const;

function values(ticket: Ticket): SqlValue[] {
  return [
    ticket.title,
    ticket.description,
    ticket.location,
    ticket.category,
    ticket.urgency,
    ticket.status,
    ticket.assignedProfessionalName,
    ticket.resolvedAt,
    ticket.resolutionCostCents,
    ticket.resolutionNote,
    ticket.createdAt,
    ticket.updatedAt,
    ticket.deletedAt,
  ];
}

const INSERT_SQL = `INSERT INTO tickets (id, ${COLUMNS.join(', ')}) VALUES (?, ${COLUMNS.map(() => '?').join(', ')})`;
const UPSERT_SQL = `INSERT INTO tickets (id, ${COLUMNS.join(', ')}, server_version)
  VALUES (?, ${COLUMNS.map(() => '?').join(', ')}, ?)
  ON CONFLICT (id) DO UPDATE SET ${COLUMNS.map((column) => `${column} = excluded.${column}`).join(', ')},
    server_version = excluded.server_version`;
const UPDATE_SQL = `UPDATE tickets SET ${COLUMNS.map((column) => `${column} = ?`).join(', ')} WHERE id = ?`;

export async function listActiveTickets(db: SqlRunner): Promise<readonly Ticket[]> {
  return (await db.all('SELECT * FROM tickets WHERE deleted_at IS NULL')).map(toTicket);
}

export async function findTicket(db: SqlRunner, id: TicketId): Promise<StoredTicket | null> {
  const row = await db.first('SELECT * FROM tickets WHERE id = ?', [id]);
  return row === null
    ? null
    : { ticket: toTicket(row), serverVersion: readNullableInt(row, 'server_version') };
}

export async function insertTicket(transaction: SqlRunner, ticket: Ticket): Promise<void> {
  await transaction.run(INSERT_SQL, [ticket.id, ...values(ticket)]);
}

export async function saveTicket(transaction: SqlRunner, ticket: Ticket): Promise<void> {
  const { changes } = await transaction.run(UPDATE_SQL, [...values(ticket), ticket.id]);
  if (changes !== 1) throw new Error('Chamado não existe mais no banco local');
}

export async function saveServerState(
  transaction: SqlRunner,
  ticket: Ticket,
  serverVersion: number,
): Promise<void> {
  await transaction.run(UPSERT_SQL, [ticket.id, ...values(ticket), serverVersion]);
}

export async function removeTicket(transaction: SqlRunner, id: TicketId): Promise<void> {
  await transaction.run('DELETE FROM tickets WHERE id = ?', [id]);
}
