import { z } from 'zod';

import { OpResult } from '../_shared/contracts/sync.ts';
import { TicketRecord } from '../_shared/contracts/ticket.ts';
import type { RpcError } from '../_shared/rpc.ts';

const TicketRow = z
  .object({
    id: z.string(),
    title: z.string(),
    description: z.string().nullable(),
    location: z.string(),
    category: z.string(),
    urgency: z.string(),
    status: z.string(),
    assigned_professional_name: z.string().nullable(),
    resolved_at: z.string().nullable(),
    resolution_cost_cents: z.number().nullable(),
    resolution_note: z.string().nullable(),
    version: z.number(),
    created_at: z.string(),
    updated_at: z.string(),
    deleted_at: z.string().nullable(),
  })
  .transform((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    location: row.location,
    category: row.category,
    urgency: row.urgency,
    status: row.status,
    assignedProfessionalName: row.assigned_professional_name,
    resolvedAt: row.resolved_at,
    resolutionCostCents: row.resolution_cost_cents,
    resolutionNote: row.resolution_note,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  }))
  .pipe(TicketRecord);

const DbResult = z.object({
  opId: z.string(),
  status: z.string(),
  record: TicketRow.optional(),
  current: TicketRow.nullable().optional(),
  code: z.string().optional(),
  retryable: z.boolean().optional(),
});

// Erros de dado inválido não melhoram com nova tentativa.
const DEFINITIVE_PG_CODES = new Set(['23502', '23503', '23514', '22P02', '22023']);

export function toRejected(opId: string, error: RpcError): OpResult {
  const definitive = DEFINITIVE_PG_CODES.has(error.code ?? '');
  return {
    opId,
    status: 'rejected',
    code: definitive ? 'validation_failed' : 'server_error',
    retryable: !definitive,
  };
}

export function toOpResult(opId: string, data: unknown): OpResult {
  const parsed = DbResult.safeParse(data);
  if (!parsed.success) {
    return { opId, status: 'rejected', code: 'invalid_server_response', retryable: false };
  }
  const result = OpResult.safeParse(parsed.data);
  if (!result.success) {
    return { opId, status: 'rejected', code: 'invalid_server_response', retryable: false };
  }
  return result.data;
}

export function blockedByPrevious(opId: string): OpResult {
  return { opId, status: 'rejected', code: 'blocked_by_previous', retryable: true };
}
