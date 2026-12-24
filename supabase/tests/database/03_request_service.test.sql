begin;
select plan(10);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'sindica-a@teste.dev'),
  ('22222222-2222-2222-2222-222222222222', 'sindico-b@teste.dev');

insert into public.professionals (id, name, category, rating, region, price_from_cents) values
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Eletricista de teste', 'electrical', 4.8, 'Centro', 12000),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'Serralheiro de teste', 'gates', 4.5, 'Centro', 15000);

insert into public.tickets (id, user_id, title, location, category, urgency) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'Lâmpada queimada', 'Garagem', 'electrical', 'low'),
  ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
   'Tomada solta', 'Hall', 'electrical', 'medium');

do $$ begin perform set_config('request.jwt.claims', '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}', true); end $$;
set local role authenticated;

create temporary table o on commit drop as
  select * from public.request_service(
    'aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001',
    current_date + 1, 'morning', 'Portaria libera a partir das 8h');

select is((select status from o), 'requested', 'o pedido nasce como solicitado');
select matches((select protocol from o), '^PD-[0-9A-F]{8}$', 'o pedido recebe um protocolo');
select is((select price_from_cents from o), 12000, 'o pedido guarda o preço de referência do momento (RN08)');
select ok(
  (select status = 'in_progress' and assigned_professional_name = 'Eletricista de teste' and version = 2
     from public.tickets where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'o chamado passa para em andamento com o nome do profissional');

select throws_ok(
  $$select public.request_service('aaaaaaaa-0000-0000-0000-000000000001',
      'bbbbbbbb-0000-0000-0000-000000000001', current_date + 1, 'morning')$$,
  'P0001', 'ticket_not_open', 'não aceita um segundo pedido para o mesmo chamado');
select throws_ok(
  $$select public.request_service('aaaaaaaa-0000-0000-0000-000000000002',
      'bbbbbbbb-0000-0000-0000-000000000002', current_date + 1, 'morning')$$,
  'P0001', 'professional_invalid', 'o profissional precisa ser da categoria do chamado');
select throws_ok(
  $$select public.request_service('aaaaaaaa-0000-0000-0000-000000000002',
      'bbbbbbbb-0000-0000-0000-000000000001', current_date - 1, 'morning')$$,
  'P0001', 'date_in_past', 'a data preferida não pode estar no passado');
select throws_ok(
  $$select public.request_service('aaaaaaaa-0000-0000-0000-000000000002',
      'bbbbbbbb-0000-0000-0000-000000000001', current_date + 1, 'night')$$,
  '23514', null, 'o turno precisa ser manhã ou tarde');

reset role;
do $$ begin perform set_config('request.jwt.claims', '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}', true); end $$;
set local role authenticated;

select throws_ok(
  $$select public.request_service('aaaaaaaa-0000-0000-0000-000000000002',
      'bbbbbbbb-0000-0000-0000-000000000001', current_date + 1, 'morning')$$,
  'P0001', 'ticket_not_found', 'outro síndico não pede serviço para chamado alheio');
select is((select count(*)::int from public.service_orders), 0, 'outro síndico não vê pedidos alheios');

select * from finish();
rollback;
