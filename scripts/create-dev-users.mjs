// Cria os dois usuários de teste no Supabase LOCAL. Recusa qualquer outro ambiente.
import { execFileSync } from 'node:child_process';

import { createClient } from '@supabase/supabase-js';

const USERS = ['sindica@predio.dev', 'sindico2@predio.dev'];
const PASSWORD = process.env.DEV_USERS_PASSWORD ?? 'predio-dev-123';

const status = JSON.parse(
  execFileSync('npx', ['supabase', 'status', '-o', 'json'], { encoding: 'utf8' }),
);
const url = status.API_URL;
const secret = status.SECRET_KEY ?? status.SERVICE_ROLE_KEY;

if (!url || !/^http:\/\/(127\.0\.0\.1|localhost)/.test(url)) {
  console.error(`Recusado: ${url ?? 'URL ausente'} não é o Supabase local.`);
  process.exit(1);
}
if (!secret) {
  console.error('Chave secreta do Supabase local não encontrada em "supabase status".');
  process.exit(1);
}

const admin = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
});

for (const email of USERS) {
  const { error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  });
  if (error && !/already/i.test(error.message)) {
    console.error(`Falha ao criar ${email}: ${error.message}`);
    process.exit(1);
  }
  console.log(`${error ? 'Já existia' : 'Criado'}: ${email}`);
}
console.log(`Senha (só local): ${PASSWORD}`);
