create table if not exists public.mare_acesso_atribuicoes (
  visitor_id text primary key,
  broker_user_id uuid not null references auth.users(id) on delete restrict,
  assigned_by uuid not null references auth.users(id) on delete restrict,
  assigned_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mare_acesso_atribuicoes_visitor_id_check
    check (visitor_id ~ '^[A-Za-z0-9-]{8,64}$')
);

alter table public.mare_acesso_atribuicoes enable row level security;
revoke all on public.mare_acesso_atribuicoes from anon, authenticated;
grant all on public.mare_acesso_atribuicoes to service_role;
