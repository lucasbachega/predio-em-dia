begin;
select plan(9);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'sindica-a@teste.dev'),
  ('22222222-2222-2222-2222-222222222222', 'sindico-b@teste.dev');

insert into public.tickets (id, user_id, title, location, category, urgency)
values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
        'Lâmpada queimada', 'Garagem', 'electrical', 'low');

insert into public.professionals (name, category, rating, region, price_from_cents)
values ('Profissional de teste', 'electrical', 4.5, 'Centro', 10000);

do $$ begin perform set_config('request.jwt.claims', '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}', true); end $$;
set local role authenticated;

select is((select count(*)::int from public.tickets), 1, 'A síndica vê o próprio chamado');
select ok((select count(*) from public.professionals) >= 1, 'O catálogo é visível para quem está logado');
select throws_ok(
  $$insert into public.tickets (id, user_id, title, location, category, urgency)
    values (gen_random_uuid(), auth.uid(), 'Direto', 'Hall', 'electrical', 'low')$$,
  '42501', null, 'Insert direto em tickets é bloqueado');
select throws_ok(
  $$update public.tickets set title = 'Alterado direto'$$,
  '42501', null, 'Update direto em tickets é bloqueado');
select throws_ok(
  $$insert into public.professionals (name, category, rating, region, price_from_cents)
    values ('Intruso', 'electrical', 5, 'Centro', 1)$$,
  '42501', null, 'O catálogo é somente leitura');
select throws_ok(
  $$select * from public.sync_processed_ops$$,
  '42501', null, 'Ops processadas não são acessíveis pelo app');

reset role;
do $$ begin perform set_config('request.jwt.claims', '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}', true); end $$;
set local role authenticated;

select is((select count(*)::int from public.tickets), 0, 'Outro síndico não vê chamados alheios');

reset role;
do $$ begin perform set_config('request.jwt.claims', '', true); end $$;
set local role anon;

select throws_ok(
  $$select public.apply_ticket_op('{}'::jsonb)$$,
  '42501', null, 'Visitante anônimo não executa apply_ticket_op');
select throws_ok(
  'select count(*) from public.tickets',
  '42501', null, 'Visitante anônimo nem chega à tabela de chamados');

select * from finish();
rollback;
