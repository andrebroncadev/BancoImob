-- BancoImob: pastas/grupos de pessoas na tela Acessos aos anúncios.
-- Andre junta manualmente quem acessou junto (ex.: link que virou
-- discussão num grupo) numa pasta com nome. A pasta guarda visitor_ids;
-- pessoa pertence a no máximo uma pasta (PK user_id + visitor_id).
-- Leitura e escrita só via service_role (api/owner-profile.js, admin);
-- RLS fecha anon/authenticated, no padrão das outras tabelas mare_*.
-- Até esta migration ser aplicada, as pastas funcionam no localStorage
-- do aparelho e sincronizam sozinhas quando as tabelas existirem.

create table if not exists public.mare_acesso_grupos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.mare_acesso_grupo_membros (
  grupo_id uuid not null references public.mare_acesso_grupos(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  visitor_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, visitor_id)
);

create index if not exists mare_acesso_grupos_user_idx
  on public.mare_acesso_grupos (user_id, created_at);
create index if not exists mare_acesso_grupo_membros_grupo_idx
  on public.mare_acesso_grupo_membros (grupo_id);

alter table public.mare_acesso_grupos enable row level security;
alter table public.mare_acesso_grupo_membros enable row level security;

revoke all on public.mare_acesso_grupos from anon, authenticated;
revoke all on public.mare_acesso_grupo_membros from anon, authenticated;
grant all on public.mare_acesso_grupos to service_role;
grant all on public.mare_acesso_grupo_membros to service_role;
