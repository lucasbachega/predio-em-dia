-- Chamados: leitura pela RLS; escrita só pelas funções (apply_ticket_op, request_service).

create table public.tickets (
  id                         uuid primary key,
  user_id                    uuid not null references auth.users (id) on delete cascade,
  title                      text not null check (char_length(title) between 3 and 80),
  description                text check (char_length(description) <= 500),
  location                   text not null check (char_length(location) between 1 and 60),
  category                   text not null
                             check (category in ('electrical', 'plumbing', 'gates', 'painting', 'cleaning')),
  urgency                    text not null check (urgency in ('low', 'medium', 'high')),
  status                     text not null default 'open'
                             check (status in ('open', 'in_progress', 'resolved')),
  assigned_professional_name text,
  resolved_at                timestamptz,
  resolution_cost_cents      integer check (resolution_cost_cents >= 0),
  resolution_note            text check (char_length(resolution_note) <= 300),
  version                    integer not null default 1,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now(),
  deleted_at                 timestamptz
);

-- Paginação do pull por cursor composto (updated_at, id).
create index tickets_user_cursor_idx on public.tickets (user_id, updated_at, id);

create or replace function public.bump_ticket_version()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.version := old.version + 1;
  new.updated_at := now();
  return new;
end;
$$;

create trigger tickets_bump_version
  before update on public.tickets
  for each row execute function public.bump_ticket_version();

alter table public.tickets enable row level security;

create policy tickets_select_own on public.tickets
  for select to authenticated
  using ((select auth.uid()) = user_id);

revoke insert, update, delete, truncate on public.tickets from anon, authenticated;
