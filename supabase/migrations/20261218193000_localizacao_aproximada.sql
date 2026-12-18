-- Localização aproximada do anúncio: centro do círculo de 600m,
-- sorteado uma vez por imóvel e estático pra sempre. Só o servidor
-- (service_role) lê/grava; cliente nunca vê coordenada real.
create table if not exists public.mare_localizacao_aproximada (
  imovel_id uuid primary key,
  lat double precision not null,
  lng double precision not null,
  created_at timestamptz not null default now()
);
alter table public.mare_localizacao_aproximada enable row level security;
