begin;
select plan(8);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'sindica-a@teste.dev'),
  ('22222222-2222-2222-2222-222222222222', 'sindico-b@teste.dev');

insert into public.professionals (id, name, category, rating, region, price_from_cents) values
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Eletricista de teste', 'electrical', 4.8, 'Centro', 12000);

insert into public.tickets (id, user_id, title, location, category, urgency) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'Lâmpada queimada', 'Garagem', 'electrical', 'low');

do $$ begin perform set_config('request.jwt.claims', '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}', true); end $$;
set local role authenticated;

create temporary table o on commit drop as
  select * from public.request_service(
    'aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001',
    current_date + 1, 'afternoon');

-- outro usuário não cancela o pedido de A
reset role;
do $$ begin perform set_config('request.jwt.claims', '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}', true); end $$;
set local role authenticated;
select throws_ok(
  format('select public.cancel_service(%L)', (select id from o)),
  'P0001', 'order_not_found', 'outro usuário não encontra o pedido');

reset role;
do $$ begin perform set_config('request.jwt.claims', '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}', true); end $$;
set local role authenticated;

select is(
  (select status from public.cancel_service((select id from o))),
  'cancelled',
  'o pedido passa para cancelado');
select ok(
  (select status = 'open' and assigned_professional_name is null and version = 3
     from public.tickets where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'o chamado volta para aberto, sem profissional, com versão nova para o pull');
select throws_ok(
  format('select public.cancel_service(%L)', (select id from o)),
  'P0001', 'order_not_active', 'não cancela duas vezes');
select throws_ok(
  $$select public.cancel_service('99999999-9999-9999-9999-999999999999')$$,
  'P0001', 'order_not_found', 'pedido inexistente');

-- depois de cancelar, dá para pedir de novo (o índice único só olha pedidos ativos)
select lives_ok(
  $$select public.request_service('aaaaaaaa-0000-0000-0000-000000000001',
      'bbbbbbbb-0000-0000-0000-000000000001', current_date + 2, 'morning')$$,
  'um novo pedido pode ser feito depois do cancelamento');

-- chamado resolvido enquanto o pedido estava ativo não volta para aberto
reset role;
update public.tickets set status = 'resolved' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
set local role authenticated;
select is(
  (select status from public.cancel_service(
    (select id from public.service_orders where status = 'requested'))),
  'cancelled', 'cancela o segundo pedido');
select is(
  (select status from public.tickets where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'resolved', 'chamado já resolvido continua resolvido');

select * from finish();
rollback;
