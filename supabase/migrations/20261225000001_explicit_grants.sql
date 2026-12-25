-- Permissões explícitas: não depender da opção "conceder acesso automático" de cada projeto.
-- O app só lê estas tabelas (a RLS escolhe as linhas); toda escrita passa pelas funções.
revoke all on public.tickets, public.professionals, public.service_orders from anon, authenticated;
grant usage on schema public to authenticated;
grant select on public.tickets, public.professionals, public.service_orders to authenticated;
