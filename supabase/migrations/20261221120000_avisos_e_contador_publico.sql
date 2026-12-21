-- Interações de comunicação e contador público independente da limpeza de relatórios.
alter table public.mare_anuncio_eventos
  drop constraint if exists mare_anuncio_eventos_event_type_check;
alter table public.mare_anuncio_eventos
  add constraint mare_anuncio_eventos_event_type_check check (event_type in (
    'pageview','engagement','gallery_open','counter_click','slider_open',
    'slider_nav','room_click','like_click','dislike_click','reaction_remove',
    'reserve_click','share_click','expand_click','location_click','phone_click',
    'contact_click','availability_click','identify','section_time','photo_view',
    'amenity_click','public_view','broker_message'
  ));

create or replace function public.mare_count_public_view()
returns trigger language plpgsql as $$
begin
  insert into public.mare_anuncio_eventos
    (id, imovel_id, visitor_id, session_id, event_type, detalhe, created_at)
  values
    (md5('public_view:' || new.id::text)::uuid, new.imovel_id, 'public-counter', 'public-counter', 'public_view', new.id::text, new.created_at)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists mare_public_view_count on public.mare_anuncio_eventos;
create trigger mare_public_view_count after insert on public.mare_anuncio_eventos
for each row when (new.event_type = 'pageview')
execute function public.mare_count_public_view();

-- Recupera os acessos ainda disponíveis no histórico.
insert into public.mare_anuncio_eventos
  (id, imovel_id, visitor_id, session_id, event_type, detalhe, created_at)
select md5('public_view:' || e.id::text)::uuid, e.imovel_id, 'public-counter', 'public-counter', 'public_view', e.id::text, e.created_at
from public.mare_anuncio_eventos e
where e.event_type = 'pageview'
on conflict (id) do nothing;

create index if not exists mare_eventos_public_view_idx
  on public.mare_anuncio_eventos (imovel_id, created_at) where event_type = 'public_view';
create index if not exists mare_eventos_broker_message_idx
  on public.mare_anuncio_eventos (imovel_id, visitor_id, created_at desc) where event_type = 'broker_message';
