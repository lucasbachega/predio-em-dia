begin;
select plan(6);

select table_privs_are('public', 'tickets', 'authenticated', array['SELECT'], 'tickets: usuário logado só lê');
select table_privs_are('public', 'professionals', 'authenticated', array['SELECT'], 'catálogo: só leitura');
select table_privs_are('public', 'service_orders', 'authenticated', array['SELECT'], 'pedidos: só leitura');
select table_privs_are('public', 'tickets', 'anon', array[]::text[], 'anon não acessa tickets');
select table_privs_are('public', 'professionals', 'anon', array[]::text[], 'anon não acessa o catálogo');
select table_privs_are('public', 'service_orders', 'anon', array[]::text[], 'anon não acessa pedidos');

select * from finish();
rollback;
