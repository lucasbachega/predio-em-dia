import { z } from 'zod';

import { OpResult } from '../_shared/contracts/sync.ts';
import { TicketRow } from '../_shared/contracts/ticket.ts';
import type { RpcError } from '../_shared/rpc.ts';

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
