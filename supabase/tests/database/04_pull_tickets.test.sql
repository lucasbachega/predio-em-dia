begin;
select plan(9);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'sindica-a@teste.dev'),
  ('22222222-2222-2222-2222-222222222222', 'sindico-b@teste.dev');

insert into public.tickets (id, user_id, title, location, category, urgency, updated_at, deleted_at) values
  ('aaaaaaaa-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'Terceiro', 'Hall', 'electrical', 'low', '2026-12-20 10:00:00.123456+00', null),
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Primeiro', 'Hall', 'electrical', 'low', '2026-12-20 09:00:00.000001+00', null),
  ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Empate', 'Hall', 'electrical', 'low', '2026-12-20 10:00:00.123456+00', null),
  ('aaaaaaaa-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'Excluído', 'Hall', 'electrical', 'low', '2026-12-21 08:00:00+00', '2026-12-21 08:00:00+00'),
  ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'De outro', 'Hall', 'electrical', 'low', '2026-12-20 11:00:00+00', null);

do $$ begin perform set_config('request.jwt.claims', '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}', true); end $$;
set local role authenticated;

select is(
  (select jsonb_agg(r ->> 'title') from jsonb_array_elements(public.pull_tickets()) r),
  '["Primeiro", "Empate", "Terceiro", "Excluído"]'::jsonb,
  'sem cursor: tudo do usuário, em ordem de updated_at e id, incluindo excluídos'
);

select is(
  (select jsonb_agg(r ->> 'title') from jsonb_array_elements(
    public.pull_tickets('2026-12-20 10:00:00.123456+00', 'aaaaaaaa-0000-0000-0000-000000000002')) r),
  '["Terceiro", "Excluído"]'::jsonb,
  'empate no updated_at é desfeito pelo id'
);

select is(
  jsonb_array_length(public.pull_tickets('2026-12-20 10:00:00.123455+00', null)),
  3,
  'o cursor respeita microssegundos'
);

select is(
  (select jsonb_agg(r ->> 'title') from jsonb_array_elements(public.pull_tickets(null, null, 2)) r),
  '["Primeiro", "Empate"]'::jsonb,
  'o limite define o tamanho da página'
);

select is(jsonb_array_length(public.pull_tickets(null, null, 0)), 1, 'limite abaixo de 1 vira 1');

select is(
  public.pull_tickets('2026-12-31 00:00:00+00', null),
  '[]'::jsonb,
  'depois da última mudança, página vazia'
);

select ok(
  (public.pull_tickets() -> 0) ? 'version' and (public.pull_tickets() -> 0) ? 'deleted_at',
  'cada linha traz versão e exclusão'
);

reset role;
do $$ begin perform set_config('request.jwt.claims', '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}', true); end $$;
set local role authenticated;
select is(
  (select jsonb_agg(r ->> 'title') from jsonb_array_elements(public.pull_tickets()) r),
  '["De outro"]'::jsonb,
  'outro usuário só vê os próprios chamados'
);

reset role;
set local role anon;
select throws_ok('select public.pull_tickets()', '42501', null, 'anon não executa o pull');

select * from finish();
rollback;
