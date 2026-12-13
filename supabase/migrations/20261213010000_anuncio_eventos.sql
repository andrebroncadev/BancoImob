-- BancoImob: controle de acesso dos anúncios públicos (analytics).
-- Quem acessou cada anúncio, até onde rolou, quanto tempo ficou (aba visível),
-- fotos alcançadas, abertura da galeria e clique no WhatsApp.
-- Anônimo por padrão: visitor_id é um código aleatório do aparelho. O nome só
-- existe se a pessoa informar voluntariamente no contato do anúncio.
-- Sem IP bruto. Escrita e leitura só via service_role (api/track.js grava,
-- api/analytics.js lê para o admin); RLS fecha anon/authenticated.
-- Até esta migration ser aplicada, o anúncio funciona normalmente e o painel
-- "Acessos aos anúncios" mostra o estado de migration pendente.

create table if not exists public.mare_anuncio_eventos (
  id uuid primary key default gen_random_uuid(),
  imovel_id uuid not null references public.mare_imoveis(id) on delete cascade,
  visitor_id text not null,
  session_id text not null,
  event_type text not null check (event_type in ('pageview', 'engagement', 'gallery_open', 'whatsapp_click', 'identify')),
  visitor_name text,
  duration_seconds integer check (duration_seconds is null or (duration_seconds >= 0 and duration_seconds <= 86400)),
  scroll_pct integer check (scroll_pct is null or (scroll_pct >= 0 and scroll_pct <= 100)),
  sections text[] not null default '{}',
  max_photo_index integer check (max_photo_index is null or max_photo_index >= 0),
  photo_total integer check (photo_total is null or photo_total >= 0),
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

create index if not exists mare_anuncio_eventos_imovel_created_idx
  on public.mare_anuncio_eventos (imovel_id, created_at desc);
create index if not exists mare_anuncio_eventos_visitor_idx
  on public.mare_anuncio_eventos (visitor_id, created_at desc);
create index if not exists mare_anuncio_eventos_session_idx
  on public.mare_anuncio_eventos (session_id);
create index if not exists mare_anuncio_eventos_created_idx
  on public.mare_anuncio_eventos (created_at desc);

alter table public.mare_anuncio_eventos enable row level security;

revoke all on public.mare_anuncio_eventos from anon, authenticated;
grant all on public.mare_anuncio_eventos to service_role;
