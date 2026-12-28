import { TicketCategory, TicketStatus, TicketUrgency } from '@contracts/ticket.ts';

import {
  readNullableInt,
  readNullableText,
  readText,
  type SqlRow,
  type SqlValue,
} from '@/modules/database';

import type { TicketRepository } from '../services/ports';
import type { Ticket, TicketId } from '../model/ticket';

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

export function createSqliteTicketRepository(): TicketRepository {
  return {
    listActive: async (db) =>
      (await db.all('SELECT * FROM tickets WHERE deleted_at IS NULL')).map(toTicket),

    find: async (db, id) => {
      const row = await db.first('SELECT * FROM tickets WHERE id = ?', [id]);
      return row === null
        ? null
        : { ticket: toTicket(row), serverVersion: readNullableInt(row, 'server_version') };
    },

    insert: async (transaction, ticket) => {
      await transaction.run(INSERT_SQL, [ticket.id, ...values(ticket)]);
    },

    save: async (transaction, ticket) => {
      const { changes } = await transaction.run(UPDATE_SQL, [...values(ticket), ticket.id]);
      if (changes !== 1) throw new Error('Chamado não existe mais no banco local');
    },

    saveServerState: async (transaction, ticket, serverVersion) => {
      await transaction.run(UPSERT_SQL, [ticket.id, ...values(ticket), serverVersion]);
    },

    remove: async (transaction, id) => {
      await transaction.run('DELETE FROM tickets WHERE id = ?', [id]);
    },
  };
}
