create table if not exists public.mare_owner_profiles (
  owner_key text primary key,
  owner_name text not null,
  details jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.mare_contract_handoffs (
  token_hash text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  imovel_id uuid not null references public.mare_imoveis(id) on delete cascade,
  owner_key text not null,
  owner_name text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.mare_owner_profiles enable row level security;
alter table public.mare_contract_handoffs enable row level security;

revoke all on public.mare_owner_profiles from anon, authenticated;
revoke all on public.mare_contract_handoffs from anon, authenticated;
grant all on public.mare_owner_profiles to service_role;
grant all on public.mare_contract_handoffs to service_role;

create index if not exists mare_contract_handoffs_expires_at_idx
  on public.mare_contract_handoffs (expires_at);
create index if not exists mare_contract_handoffs_user_id_idx
  on public.mare_contract_handoffs (user_id);