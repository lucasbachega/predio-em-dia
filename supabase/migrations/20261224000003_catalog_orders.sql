-- Catálogo fictício de profissionais e pedidos simulados ao Gisul.

create table public.professionals (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  category         text not null
                   check (category in ('electrical', 'plumbing', 'gates', 'painting', 'cleaning')),
  rating           numeric(2, 1) not null check (rating between 0 and 5),
  reviews_count    integer not null default 0 check (reviews_count >= 0),
  region           text not null,
  price_from_cents integer not null check (price_from_cents > 0),
  bio              text
);

create index professionals_category_rating_idx on public.professionals (category, rating desc);

alter table public.professionals enable row level security;

create policy professionals_read on public.professionals
  for select to authenticated
  using (true);

revoke insert, update, delete, truncate on public.professionals from anon, authenticated;

create table public.service_orders (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  ticket_id        uuid not null references public.tickets (id) on delete cascade,
  professional_id  uuid not null references public.professionals (id),
  status           text not null default 'requested' check (status in ('requested', 'cancelled')),
  preferred_date   date not null,
  preferred_period text not null check (preferred_period in ('morning', 'afternoon')),
  notes            text check (char_length(notes) <= 300),
  price_from_cents integer not null,
  protocol         text generated always as
                     ('PD-' || upper(left(replace(id::text, '-', ''), 8))) stored,
  created_at       timestamptz not null default now()
);

create unique index service_orders_one_active_per_ticket
  on public.service_orders (ticket_id) where status = 'requested';

create index service_orders_user_idx on public.service_orders (user_id, created_at desc);

alter table public.service_orders enable row level security;

create policy service_orders_select_own on public.service_orders
  for select to authenticated
  using ((select auth.uid()) = user_id);

revoke insert, update, delete, truncate on public.service_orders from anon, authenticated;

-- Cria o pedido e move o chamado para "em andamento" numa única transação.
create or replace function public.request_service(
  p_ticket_id        uuid,
  p_professional_id  uuid,
  p_preferred_date   date,
  p_preferred_period text,
  p_notes            text default null
)
returns public.service_orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_ticket public.tickets;
  v_pro    public.professionals;
  v_order  public.service_orders;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '28000';
  end if;

  select * into v_ticket
    from public.tickets
   where id = p_ticket_id and user_id = v_uid and deleted_at is null
     for update;
  if not found then
    raise exception 'ticket_not_found';
  end if;
  if v_ticket.status <> 'open' then
    raise exception 'ticket_not_open';
  end if;

  select * into v_pro from public.professionals where id = p_professional_id;
  if not found or v_pro.category <> v_ticket.category then
    raise exception 'professional_invalid';
  end if;

  -- current_date segue o fuso do banco (UTC no Supabase).
  if p_preferred_date < current_date then
    raise exception 'date_in_past';
  end if;

  insert into public.service_orders
    (user_id, ticket_id, professional_id, preferred_date, preferred_period, notes, price_from_cents)
  values
    (v_uid, p_ticket_id, p_professional_id, p_preferred_date, p_preferred_period, p_notes,
     v_pro.price_from_cents)
  returning * into v_order;

  update public.tickets
     set status = 'in_progress', assigned_professional_name = v_pro.name
   where id = p_ticket_id;

  return v_order;
end;
$$;

revoke execute on function public.request_service(uuid, uuid, date, text, text) from public, anon;
grant execute on function public.request_service(uuid, uuid, date, text, text) to authenticated;
