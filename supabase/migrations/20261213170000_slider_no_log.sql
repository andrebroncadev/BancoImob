-- Log completo do anúncio: abertura e navegação do slider detectadas,
-- além de galeria, cômodos, like/dislike e reserva.
-- Idempotente: pode rodar tenham as migrations anteriores sido aplicadas ou não.
-- Não altera nenhuma outra tabela, não apaga dados, sem policies públicas:
-- mare_anuncio_eventos segue com RLS e acesso só via service_role.
alter table public.mare_fotos_imovel
  add column if not exists ambiente text;

alter table public.mare_anuncio_eventos
  add column if not exists ambiente text;

alter table public.mare_anuncio_eventos
  drop constraint if exists mare_anuncio_eventos_event_type_check;

alter table public.mare_anuncio_eventos
  add constraint mare_anuncio_eventos_event_type_check
  check (event_type in (
    'pageview', 'engagement', 'gallery_open', 'counter_click',
    'slider_open', 'slider_nav', 'room_click',
    'like_click', 'dislike_click', 'reaction_remove', 'reserve_click',
    'share_click', 'expand_click', 'location_click', 'phone_click',
    'contact_click', 'availability_click', 'whatsapp_click', 'identify'
  ));
