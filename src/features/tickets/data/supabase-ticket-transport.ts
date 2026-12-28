import { SyncPushResponse, TicketOp } from '@contracts/sync.ts';
import { TicketRow } from '@contracts/ticket.ts';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { z } from 'zod';

import { failure, success, type Result } from '@/utils/result';
import type {
  OperationOutcome,
  OutboxOperation,
  SyncTransport,
  TransportFailure,
} from '@/modules/offline';

import type { AppSupabaseClient } from '@/modules/api/client';

const PushCursor = z.object({ updatedAt: z.string(), id: z.uuid() });
const Rows = z.array(z.unknown());

function toContractOperation(operation: OutboxOperation): unknown {
  const base = { opId: operation.opId, entity: operation.entity, entityId: operation.entityId };
  if (operation.kind === 'create') return { ...base, kind: 'create', data: operation.payload };
  if (operation.kind === 'update') {
    return {
      ...base,
      kind: 'update',
      baseVersion: operation.baseVersion,
      patch: operation.payload,
    };
  }
  return { ...base, kind: 'delete', baseVersion: operation.baseVersion };
}

function fromStatus(status: number): TransportFailure {
  if (status === 401) return { kind: 'unauthorized' };
  if (status === 0 || status === 408 || status === 429 || status >= 500) {
    return { kind: 'temporary', detail: `http_${String(status)}` };
  }
  return { kind: 'definitive', detail: `http_${String(status)}` };
}

function functionFailure(error: unknown): TransportFailure {
  if (error instanceof FunctionsHttpError) {
    const context: unknown = error.context;
    return fromStatus(context instanceof Response ? context.status : 0);
  }
  // Sem resposta (rede, timeout, relay): o servidor pode ou não ter recebido; reenviar é seguro.
  return { kind: 'temporary', detail: 'network' };
}

const INVALID_RESPONSE: TransportFailure = { kind: 'temporary', detail: 'invalid_response' };

export function createSupabaseTicketTransport(
  client: AppSupabaseClient,
  { timeoutMs = 15_000 }: { readonly timeoutMs?: number } = {},
): SyncTransport {
  return {
    push: async (operations) => {
      const valid: TicketOp[] = [];
      const invalid: OperationOutcome[] = [];
      for (const operation of operations) {
        const parsed = TicketOp.safeParse(toContractOperation(operation));
        if (parsed.success) valid.push(parsed.data);
        else
          invalid.push({
            opId: operation.opId,
            status: 'rejected',
            code: 'invalid_local_op',
            retryable: false,
          });
      }
      if (valid.length === 0) return success(invalid);

      const response = await client.functions.invoke('sync-push', {
        body: { ops: valid },
        timeout: timeoutMs,
      });
      if (response.error !== null) return failure(functionFailure(response.error));
      const parsed = SyncPushResponse.safeParse(response.data);
      if (!parsed.success) return failure(INVALID_RESPONSE);
      return success([...parsed.data.results, ...invalid]);
    },

    pull: async (_entity, cursor, limit) => {
      const after = cursor === null ? null : PushCursor.parse(JSON.parse(cursor));
      const response = await client.rpc('pull_tickets', {
        ...(after === null ? {} : { p_after_updated_at: after.updatedAt, p_after_id: after.id }),
        p_limit: limit,
      });
      if (response.error !== null) return failure(fromStatus(response.status));

      const rows = Rows.safeParse(response.data);
      if (!rows.success) return failure(INVALID_RESPONSE);
      const records = rows.data.map((row) => TicketRow.safeParse(row));
      if (records.some((record) => !record.success)) return failure(INVALID_RESPONSE);
      const parsed = records.flatMap((record) => (record.success ? [record.data] : []));

      const last = parsed.at(-1);
      // O updated_at volta como o texto do servidor, com microssegundos: é ele que vai no cursor.
      return success({
        records: parsed,
        next:
          last === undefined ? null : JSON.stringify({ updatedAt: last.updatedAt, id: last.id }),
      });
    },

    fetch: async (_entity, id): Promise<Result<unknown, TransportFailure>> => {
      const { data, error, status } = await client
        .from('tickets')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error !== null) return failure(fromStatus(status));
      if (data === null) return success(null);
      const record = TicketRow.safeParse(data);
      return record.success ? success(record.data) : failure(INVALID_RESPONSE);
    },
  };
}
