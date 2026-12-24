import { createClient } from '@supabase/supabase-js';

import type { RpcClient } from './rpc.ts';

// O cliente usa o JWT do próprio usuário: auth.uid() e RLS continuam valendo dentro do banco.
export function createUserRpcClient(req: Request): RpcClient | null {
  const authorization = req.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return null;

  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY');
  if (!url || !key) throw new Error('SUPABASE_URL e a chave pública precisam estar definidas');

  const client = createClient(url, key, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return {
    async rpc(fn, args) {
      const { data, error } = await client.rpc(fn, args);
      return { data: data as unknown, error };
    },
  };
}
