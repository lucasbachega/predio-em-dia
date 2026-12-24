begin;
select plan(19);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'sindica-a@teste.dev'),
  ('22222222-2222-2222-2222-222222222222', 'sindico-b@teste.dev');

do $$ begin perform set_config('request.jwt.claims', '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}', true); end $$;
set local role authenticated;

create temporary table r (step text primary key, result jsonb) on commit drop;

-- create
insert into r values ('create', public.apply_ticket_op(
  '{"opId": "00000000-0000-4000-8000-000000000001", "entity": "ticket", "kind": "create",
    "entityId": "aaaaaaaa-0000-0000-0000-000000000001",
    "data": {"title": "Portão com ruído", "description": null, "location": "Garagem",
             "category": "gates", "urgency": "high"}}'));
select is((select result ->> 'status' from r where step = 'create'), 'applied', 'create é aplicado');
select is((select (result -> 'record' ->> 'version')::int from r where step = 'create'), 1, 'create nasce na versão 1');
select is((select result -> 'record' ->> 'user_id' from r where step = 'create'),
  '11111111-1111-1111-1111-111111111111', 'o dono vem do token, não do payload');

-- reenvio do mesmo op_id
insert into r values ('create-again', public.apply_ticket_op(
  '{"opId": "00000000-0000-4000-8000-000000000001", "entity": "ticket", "kind": "create",
    "entityId": "aaaaaaaa-0000-0000-0000-000000000001",
    "data": {"title": "Portão com ruído", "description": null, "location": "Garagem",
             "category": "gates", "urgency": "high"}}'));
select is((select result ->> 'status' from r where step = 'create-again'), 'duplicate', 'reenvio devolve duplicate');
select is((select count(*)::int from public.tickets), 1, 'reenvio não cria outro chamado');

-- update com a versão certa
insert into r values ('update', public.apply_ticket_op(
  '{"opId": "00000000-0000-4000-8000-000000000002", "entity": "ticket", "kind": "update",
    "entityId": "aaaaaaaa-0000-0000-0000-000000000001", "baseVersion": 1,
    "patch": {"title": "Portão com ruído alto", "description": "Barulho no motor"}}'));
select is((select result ->> 'status' from r where step = 'update'), 'applied', 'update na versão certa é aplicado');
select is((select version from public.tickets), 2, 'update sobe a versão');

-- reenvio do update já aplicado não vira falso conflito
insert into r values ('update-again', public.apply_ticket_op(
  '{"opId": "00000000-0000-4000-8000-000000000002", "entity": "ticket", "kind": "update",
    "entityId": "aaaaaaaa-0000-0000-0000-000000000001", "baseVersion": 1,
    "patch": {"title": "Portão com ruído alto", "description": "Barulho no motor"}}'));
select is((select result ->> 'status' from r where step = 'update-again'), 'duplicate',
  'reenvio de update aplicado devolve duplicate, não conflito');

-- versão desatualizada
insert into r values ('stale', public.apply_ticket_op(
  '{"opId": "00000000-0000-4000-8000-000000000003", "entity": "ticket", "kind": "update",
    "entityId": "aaaaaaaa-0000-0000-0000-000000000001", "baseVersion": 1,
    "patch": {"urgency": "low"}}'));
select is((select result ->> 'status' from r where step = 'stale'), 'conflict', 'versão desatualizada gera conflito');
select is((select (result -> 'current' ->> 'version')::int from r where step = 'stale'), 2,
  'o conflito devolve a versão atual do servidor');

-- "em andamento" não vem do app
insert into r values ('in-progress', public.apply_ticket_op(
  '{"opId": "00000000-0000-4000-8000-000000000004", "entity": "ticket", "kind": "update",
    "entityId": "aaaaaaaa-0000-0000-0000-000000000001", "baseVersion": 2,
    "patch": {"status": "in_progress"}}'));
select is((select result ->> 'code' from r where step = 'in-progress'), 'invalid_transition',
  'o app não move o chamado para em andamento');

-- resolver com custo
insert into r values ('resolve', public.apply_ticket_op(
  '{"opId": "00000000-0000-4000-8000-000000000005", "entity": "ticket", "kind": "update",
    "entityId": "aaaaaaaa-0000-0000-0000-000000000001", "baseVersion": 2,
    "patch": {"status": "resolved", "resolutionCostCents": 18000, "resolutionNote": "Troca do capacitor"}}'));
select ok((select resolved_at is not null and resolution_cost_cents = 18000 from public.tickets),
  'resolver preenche a data e o custo');

-- reabrir limpa a resolução
insert into r values ('reopen', public.apply_ticket_op(
  '{"opId": "00000000-0000-4000-8000-000000000006", "entity": "ticket", "kind": "update",
    "entityId": "aaaaaaaa-0000-0000-0000-000000000001", "baseVersion": 3,
    "patch": {"status": "open"}}'));
select ok((select status = 'open' and resolved_at is null and resolution_cost_cents is null
             and resolution_note is null from public.tickets),
  'reabrir limpa data, custo e observação (RN10)');

-- chave presente com null define null
insert into r values ('clear-description', public.apply_ticket_op(
  '{"opId": "00000000-0000-4000-8000-000000000007", "entity": "ticket", "kind": "update",
    "entityId": "aaaaaaaa-0000-0000-0000-000000000001", "baseVersion": 4,
    "patch": {"description": null}}'));
select ok((select description is null and title = 'Portão com ruído alto' from public.tickets),
  'patch com null limpa só o campo enviado');

-- outro usuário
reset role;
do $$ begin perform set_config('request.jwt.claims', '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}', true); end $$;
set local role authenticated;
insert into r values ('other-user', public.apply_ticket_op(
  '{"opId": "00000000-0000-4000-8000-000000000008", "entity": "ticket", "kind": "update",
    "entityId": "aaaaaaaa-0000-0000-0000-000000000001", "baseVersion": 5,
    "patch": {"title": "Invasão"}}'));
select is((select result ->> 'status' from r where step = 'other-user'), 'conflict',
  'outro usuário não altera o chamado');
select ok((select result -> 'current' = 'null'::jsonb from r where step = 'other-user'),
  'e não recebe os dados dele no conflito');

reset role;
do $$ begin perform set_config('request.jwt.claims', '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}', true); end $$;
set local role authenticated;

-- exclusão
insert into r values ('delete', public.apply_ticket_op(
  '{"opId": "00000000-0000-4000-8000-000000000009", "entity": "ticket", "kind": "delete",
    "entityId": "aaaaaaaa-0000-0000-0000-000000000001", "baseVersion": 5}'));
select ok((select deleted_at is not null from public.tickets), 'delete é soft delete');

insert into r values ('after-delete', public.apply_ticket_op(
  '{"opId": "00000000-0000-4000-8000-000000000010", "entity": "ticket", "kind": "update",
    "entityId": "aaaaaaaa-0000-0000-0000-000000000001", "baseVersion": 6,
    "patch": {"title": "Depois de excluir"}}'));
select is((select result ->> 'status' from r where step = 'after-delete'), 'conflict',
  'editar um chamado excluído gera conflito');

-- validação do banco
select throws_ok(
  $$select public.apply_ticket_op(
    '{"opId": "00000000-0000-4000-8000-000000000011", "entity": "ticket", "kind": "create",
      "entityId": "aaaaaaaa-0000-0000-0000-000000000002",
      "data": {"title": "ab", "description": null, "location": "Hall",
               "category": "gates", "urgency": "low"}}')$$,
  '23514', null, 'o banco recusa título curto mesmo se o app falhar');

select * from finish();
rollback;
