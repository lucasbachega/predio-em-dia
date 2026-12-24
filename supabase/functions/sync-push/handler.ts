import {
  type OpResult,
  SyncPushRequest,
  type SyncPushResponse,
} from '../_shared/contracts/sync.ts';
import { json, problem } from '../_shared/http.ts';
import { isAuthError, type RpcClient } from '../_shared/rpc.ts';

import { blockedByPrevious, toOpResult, toRejected } from './mappers.ts';

export interface SyncPushDeps {
  getClient(req: Request): RpcClient | null;
}

const SETTLED = new Set<OpResult['status']>(['applied', 'duplicate']);

export function createSyncPushHandler(deps: SyncPushDeps): (req: Request) => Promise<Response> {
  return async (req) => {
    if (req.method !== 'POST') return problem(405, 'method_not_allowed');

    const client = deps.getClient(req);
    if (!client) return problem(401, 'unauthenticated');

    const body: unknown = await req.json().catch(() => null);
    const parsed = SyncPushRequest.safeParse(body);
    if (!parsed.success) return problem(422, 'invalid_request', parsed.error.issues);

    const results: OpResult[] = [];
    // Uma op que não assentou trava as seguintes da mesma entidade: elas dependem dela.
    const blockedEntities = new Set<string>();

    for (const op of parsed.data.ops) {
      if (blockedEntities.has(op.entityId)) {
        results.push(blockedByPrevious(op.opId));
        continue;
      }

      const { data, error } = await client.rpc('apply_ticket_op', { p_op: op });
      if (error && isAuthError(error)) return problem(401, 'unauthenticated');

      const result = error ? toRejected(op.opId, error) : toOpResult(op.opId, data);
      if (!SETTLED.has(result.status)) blockedEntities.add(op.entityId);
      results.push(result);
    }

    return json<SyncPushResponse>({ results });
  };
}
