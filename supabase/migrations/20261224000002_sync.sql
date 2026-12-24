-- Fila offline: idempotência por op_id e controle de versão otimista.

create table public.sync_processed_ops (
  op_id        uuid primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  result       jsonb not null,
  processed_at timestamptz not null default now()
);

alter table public.sync_processed_ops enable row level security;
revoke all on public.sync_processed_ops from anon, authenticated;

create or replace function public.ticket_transition_allowed(p_from text, p_to text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_from = p_to
      or (p_from, p_to) in (('open', 'resolved'), ('in_progress', 'resolved'), ('resolved', 'open'));
$$;

-- security definer: as tabelas não aceitam escrita direta do app, então a função escreve
-- com o dono dela. Por isso toda leitura e escrita aqui filtra por auth.uid().
create or replace function public.apply_ticket_op(p_op jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid  := auth.uid();
  v_op_id  uuid  := (p_op ->> 'opId')::uuid;
  v_id     uuid  := (p_op ->> 'entityId')::uuid;
  v_kind   text  := p_op ->> 'kind';
  v_base   int   := (p_op ->> 'baseVersion')::int;
  v_data   jsonb := coalesce(p_op -> 'data', p_op -> 'patch', '{}'::jsonb);
  v_row    public.tickets;
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '28000';
  end if;

  if v_kind is null or v_kind not in ('create', 'update', 'delete') then
    raise exception 'invalid_op_kind' using errcode = '22023';
  end if;

  select result into v_result
    from public.sync_processed_ops
   where op_id = v_op_id and user_id = v_uid;
  if found then
    return v_result || '{"status": "duplicate"}'::jsonb;
  end if;

  if v_kind = 'create' then
    insert into public.tickets (id, user_id, title, description, location, category, urgency)
    values (v_id, v_uid, v_data ->> 'title', v_data ->> 'description', v_data ->> 'location',
            v_data ->> 'category', v_data ->> 'urgency')
    on conflict (id) do nothing
    returning * into v_row;

    if v_row.id is null then
      select * into v_row from public.tickets where id = v_id and user_id = v_uid;
      return jsonb_build_object('opId', v_op_id, 'status', 'conflict',
        'current', case when v_row.id is null then null else to_jsonb(v_row) end);
    end if;
  else
    select * into v_row
      from public.tickets
     where id = v_id and user_id = v_uid
       for update;

    if v_row.id is null or v_row.version <> v_base or v_row.deleted_at is not null then
      return jsonb_build_object('opId', v_op_id, 'status', 'conflict',
        'current', case when v_row.id is null then null else to_jsonb(v_row) end);
    end if;

    if v_kind = 'delete' then
      if v_row.status = 'in_progress' then
        return jsonb_build_object('opId', v_op_id, 'status', 'rejected',
          'code', 'ticket_in_progress', 'retryable', false);
      end if;

      update public.tickets set deleted_at = now() where id = v_id returning * into v_row;
    else
      if v_data ? 'status' and (
           v_data ->> 'status' = 'in_progress'
           or not public.ticket_transition_allowed(v_row.status, v_data ->> 'status')) then
        return jsonb_build_object('opId', v_op_id, 'status', 'rejected',
          'code', 'invalid_transition', 'retryable', false);
      end if;

      -- "Chave presente" distingue "definir como null" de "não alterar".
      update public.tickets set
        title       = case when v_data ? 'title'       then v_data ->> 'title'       else title end,
        description = case when v_data ? 'description' then v_data ->> 'description' else description end,
        location    = case when v_data ? 'location'    then v_data ->> 'location'    else location end,
        category    = case when v_data ? 'category'    then v_data ->> 'category'    else category end,
        urgency     = case when v_data ? 'urgency'     then v_data ->> 'urgency'     else urgency end,
        status      = case when v_data ? 'status'      then v_data ->> 'status'      else status end,
        resolved_at = case
                        when not v_data ? 'status' then resolved_at
                        when v_data ->> 'status' = 'resolved' then coalesce(resolved_at, now())
                        else null
                      end,
        resolution_cost_cents = case
                                  when v_data ? 'resolutionCostCents'
                                    then (v_data ->> 'resolutionCostCents')::int
                                  when v_data ->> 'status' = 'open' then null
                                  else resolution_cost_cents
                                end,
        resolution_note = case
                            when v_data ? 'resolutionNote' then v_data ->> 'resolutionNote'
                            when v_data ->> 'status' = 'open' then null
                            else resolution_note
                          end
      where id = v_id
      returning * into v_row;
    end if;
  end if;

  v_result := jsonb_build_object('opId', v_op_id, 'status', 'applied', 'record', to_jsonb(v_row));

  insert into public.sync_processed_ops (op_id, user_id, result)
  values (v_op_id, v_uid, v_result);

  return v_result;
end;
$$;

revoke execute on function public.apply_ticket_op(jsonb) from public, anon;
grant execute on function public.apply_ticket_op(jsonb) to authenticated;
