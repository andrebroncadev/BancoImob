-- BancoImob: inteligência dos anúncios públicos.
-- Migration combinada e idempotente: funciona se a migration original
-- (20261213010000_anuncio_eventos.sql) já foi aplicada ou ainda não.
-- Não apaga dados, não altera outras tabelas e não cria policies públicas.
-- RLS ligada nas duas tabelas; acesso somente via service_role.

create table if not exists public.mare_anuncio_eventos (
  id uuid primary key default gen_random_uuid(),
  imovel_id uuid not null references public.mare_imoveis(id) on delete cascade,
  visitor_id text not null,
  session_id text not null,
  event_type text not null,
  visitor_name text,
  duration_seconds integer check (duration_seconds is null or (duration_seconds >= 0 and duration_seconds <= 86400)),
  scroll_pct integer check (scroll_pct is null or (scroll_pct >= 0 and scroll_pct <= 100)),
  sections text[] not null default '{}',
  max_photo_index integer check (max_photo_index is null or max_photo_index >= 0),
  photo_total integer check (photo_total is null or photo_total >= 0),
  photos_viewed integer check (photos_viewed is null or photos_viewed >= 0),
  ref_code text,
  referrer text,
  origem text,
  device_type text check (device_type is null or device_type in ('celular', 'tablet', 'pc')),
  browser text,
  os text,
  language text,
  screen_width integer,
  screen_height integer,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  created_at timestamptz not null default now()
);

alter table public.mare_anuncio_eventos
  add column if not exists photos_viewed integer,
  add column if not exists ref_code text;

alter table public.mare_anuncio_eventos
  add column if not exists ambiente text;

alter table public.mare_anuncio_eventos
  drop constraint if exists mare_anuncio_eventos_event_type_check;

alter table public.mare_anuncio_eventos
  add constraint mare_anuncio_eventos_event_type_check
  check (event_type in (
    'pageview', 'engagement', 'gallery_open', 'counter_click', 'room_click', 'like_click', 'dislike_click', 'reaction_remove', 'reserve_click', 'share_click', 'expand_click',
    'location_click', 'phone_click', 'contact_click', 'availability_click',
    'whatsapp_click', 'identify'
  ));

alter table public.mare_anuncio_eventos
  drop constraint if exists mare_anuncio_eventos_photos_viewed_check;

alter table public.mare_anuncio_eventos
  add constraint mare_anuncio_eventos_photos_viewed_check
  check (photos_viewed is null or photos_viewed >= 0);

create index if not exists mare_anuncio_eventos_imovel_created_idx
  on public.mare_anuncio_eventos (imovel_id, created_at desc);
create index if not exists mare_anuncio_eventos_visitor_idx
  on public.mare_anuncio_eventos (visitor_id, created_at desc);
create index if not exists mare_anuncio_eventos_session_idx
  on public.mare_anuncio_eventos (session_id);
create index if not exists mare_anuncio_eventos_created_idx
  on public.mare_anuncio_eventos (created_at desc);
create index if not exists mare_anuncio_eventos_ref_idx
  on public.mare_anuncio_eventos (ref_code, created_at desc)
  where ref_code is not null;

create table if not exists public.mare_anuncio_refs (
  code text primary key,
  imovel_id uuid not null references public.mare_imoveis(id) on delete cascade,
  label text not null,
  created_at timestamptz not null default now()
);

create index if not exists mare_anuncio_refs_imovel_created_idx
  on public.mare_anuncio_refs (imovel_id, created_at desc);

alter table public.mare_anuncio_eventos enable row level security;
alter table public.mare_anuncio_refs enable row level security;

revoke all on public.mare_anuncio_eventos from anon, authenticated;
revoke all on public.mare_anuncio_refs from anon, authenticated;
grant all on public.mare_anuncio_eventos to service_role;
grant all on public.mare_anuncio_refs to service_role;
