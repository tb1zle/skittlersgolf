create table if not exists public.league_state (
  id bigint primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.league_state enable row level security;

-- Browser clients receive no direct table access. Reads and writes go through
-- the Next.js server route using the server-only Supabase secret key.
revoke all on table public.league_state from anon, authenticated;

insert into public.league_state (id, payload)
values (1, '{}'::jsonb)
on conflict (id) do nothing;
