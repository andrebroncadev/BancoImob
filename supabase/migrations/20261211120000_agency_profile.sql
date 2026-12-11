create table if not exists public.mare_agency_profile (
  id text primary key,
  details jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.mare_agency_profile enable row level security;

revoke all on public.mare_agency_profile from anon, authenticated;
grant all on public.mare_agency_profile to service_role;
