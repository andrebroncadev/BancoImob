alter table public.mare_broker_profiles
  add column if not exists creci_document_url text,
  add column if not exists is_active boolean not null default true;

comment on column public.mare_broker_profiles.creci_document_url is
  'URL pública do documento profissional CRECI do corretor.';
comment on column public.mare_broker_profiles.is_active is
  'Controla se o perfil profissional pode ser exibido nos links públicos.';

create or replace function public.mare_public_listing_for_broker(
  p_imovel_id uuid,
  p_broker_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select case
    when listing.payload is null then null
    else jsonb_set(
      listing.payload,
      '{corretor}',
      coalesce(
        (
          select jsonb_build_object(
            'nome', p.display_name,
            'whatsapp', p.whatsapp,
            'creci', p.creci,
            'foto_url', p.photo_url,
            'creci_document_url', p.creci_document_url
          )
          from public.mare_broker_profiles p
          where p.user_id = p_broker_id
            and p.is_active is true
        ),
        '{}'::jsonb
      ),
      true
    )
  end
  from (
    select public.mare_public_listing(p_imovel_id) as payload
  ) as listing;
$function$;

revoke all on function public.mare_public_listing_for_broker(uuid, uuid)
  from public, anon, authenticated;

grant execute on function public.mare_public_listing_for_broker(uuid, uuid)
  to anon, authenticated;

comment on function public.mare_public_listing_for_broker(uuid, uuid) is
  'Retorna anúncio público com dados profissionais do corretor ativo indicado no link; expõe somente nome, WhatsApp, CRECI, foto e link do documento CRECI.';
