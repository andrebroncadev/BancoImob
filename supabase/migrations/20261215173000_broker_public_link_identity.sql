-- Resolve o corretor responsável pelo link compartilhado sem alterar
-- a propriedade do imóvel nem os eventos históricos de acesso.
-- A função pública retorna somente os campos profissionais já exibidos
-- no anúncio: nome, WhatsApp, CRECI e foto.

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
            'foto_url', p.photo_url
          )
          from public.mare_broker_profiles p
          where p.user_id = p_broker_id
        ),
        listing.payload -> 'corretor',
        'null'::jsonb
      ),
      true
    )
  end
  from (
    select public.mare_public_listing(p_imovel_id) as payload
  ) as listing;
$function$;

-- SECURITY DEFINER é intencional: o anúncio é público e o perfil é
-- escolhido pelo UUID presente no link. A resposta limita-se aos quatro
-- campos profissionais acima; a tabela continua protegida por RLS.
revoke all on function public.mare_public_listing_for_broker(uuid, uuid)
  from public, anon, authenticated;

grant execute on function public.mare_public_listing_for_broker(uuid, uuid)
  to anon, authenticated;

comment on function public.mare_public_listing_for_broker(uuid, uuid) is
  'Retorna anúncio público com perfil profissional do corretor indicado no link; expõe apenas nome, WhatsApp, CRECI e foto.';
