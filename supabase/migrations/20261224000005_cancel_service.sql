-- Cancela o pedido simulado e devolve o chamado para "aberto" numa única transação (RN14).
create or replace function public.cancel_service(p_order_id uuid)
returns public.service_orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_order public.service_orders;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '28000';
  end if;

  select * into v_order
    from public.service_orders
   where id = p_order_id and user_id = v_uid
     for update;
  if not found then
    raise exception 'order_not_found';
  end if;
  if v_order.status <> 'requested' then
    raise exception 'order_not_active';
  end if;

  update public.service_orders set status = 'cancelled' where id = p_order_id
  returning * into v_order;

  -- Só volta para aberto se o chamado ainda estiver em andamento (pode ter sido resolvido).
  update public.tickets
     set status = 'open', assigned_professional_name = null
   where id = v_order.ticket_id and user_id = v_uid and status = 'in_progress';

  return v_order;
end;
$$;

revoke execute on function public.cancel_service(uuid) from public, anon;
grant execute on function public.cancel_service(uuid) to authenticated;
