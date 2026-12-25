-- Pull da fila offline: o que mudou depois do cursor (updated_at, id), incluindo excluídos.
-- security invoker: roda com o usuário do token, então a RLS de tickets decide o que ele vê.
create or replace function public.pull_tickets(
  p_after_updated_at timestamptz default null,
  p_after_id uuid default null,
  p_limit int default 200
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(page) order by page.updated_at, page.id), '[]'::jsonb)
  from (
    select *
      from public.tickets t
     where p_after_updated_at is null
        or t.updated_at > p_after_updated_at
        or (t.updated_at = p_after_updated_at and t.id > p_after_id)
     order by t.updated_at, t.id
     limit least(greatest(coalesce(p_limit, 200), 1), 500)
  ) page
$$;

revoke execute on function public.pull_tickets(timestamptz, uuid, int) from public, anon;
grant execute on function public.pull_tickets(timestamptz, uuid, int) to authenticated;
