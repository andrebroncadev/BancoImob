alter table public.mare_anuncio_eventos
  drop constraint if exists mare_anuncio_eventos_event_type_check;

alter table public.mare_anuncio_eventos
  add constraint mare_anuncio_eventos_event_type_check
  check (event_type = any (array[
    'pageview','engagement','gallery_open','counter_click','slider_open',
    'slider_nav','room_click','like_click','dislike_click','reaction_remove',
    'reserve_click','share_click','expand_click','location_click','phone_click',
    'contact_click','availability_click','identify','section_time','photo_view',
    'amenity_click','public_view','broker_message','exit_report'
  ]::text[]));
