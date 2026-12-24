import { createUserRpcClient } from '../_shared/auth.ts';

import { createSyncPushHandler } from './handler.ts';

Deno.serve(createSyncPushHandler({ getClient: createUserRpcClient }));
