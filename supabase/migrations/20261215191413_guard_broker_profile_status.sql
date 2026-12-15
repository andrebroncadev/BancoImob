create or replace function public.mare_guard_broker_profile_admin_fields()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  if coalesce(auth.role(), '') = 'authenticated'
     and new.is_active is distinct from old.is_active then
    raise exception 'O status ativo do perfil só pode ser alterado pelo administrador.';
  end if;
  return new;
end;
$function$;

drop trigger if exists trg_mare_guard_broker_profile_admin_fields
  on public.mare_broker_profiles;

create trigger trg_mare_guard_broker_profile_admin_fields
before update on public.mare_broker_profiles
for each row execute function public.mare_guard_broker_profile_admin_fields();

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
            and exists (
              select 1
              from auth.users u
              where u.id = p.user_id
                and (u.banned_until is null or u.banned_until <= pg_catalog.now())
            )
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
  'Retorna dados profissionais somente de corretores ativos e não bloqueados. O visitante recebe apenas nome, WhatsApp, CRECI, foto e link do documento CRECI.';
