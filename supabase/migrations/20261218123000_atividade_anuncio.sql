-- Atividade no anúncio estilo Shopify: tempo por seção, foto onde
-- parou e comodidade tocada. Coluna `detalhe` guarda a seção ou a
-- comodidade; duration_seconds guarda o tempo. Idempotente; o código
-- grava sem `detalhe` (e depois só o núcleo antigo) se a migration
-- ainda não tiver sido aplicada.
alter table public.mare_anuncio_eventos
  add column if not exists detalhe text;

alter table public.mare_anuncio_eventos
  drop constraint if exists mare_anuncio_eventos_event_type_check;
alter table public.mare_anuncio_eventos
  add constraint mare_anuncio_eventos_event_type_check
  check (event_type in (
    'pageview', 'engagement', 'gallery_open', 'counter_click', 'slider_open',
    'slider_nav', 'room_click', 'like_click', 'dislike_click',
    'reaction_remove', 'reserve_click', 'share_click', 'expand_click',
    'location_click', 'phone_click', 'contact_click',
    'availability_click', 'identify',
    'section_time', 'photo_view', 'amenity_click'
  ));
