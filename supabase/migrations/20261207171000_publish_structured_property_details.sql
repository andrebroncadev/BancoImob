create or replace function public.mare_public_listing(p_imovel_id uuid)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select case when i.id is null then null else jsonb_build_object(
    'id', i.id, 'titulo', i.titulo, 'bairro', i.bairro, 'cidade', i.cidade, 'uf', i.uf,
    'capacidade', i.capacidade, 'dormitorios', i.dormitorios, 'suites', i.suites,
    'camas', i.camas, 'piscina', i.piscina, 'churrasqueira', i.churrasqueira,
    'area_gourmet', i.area_gourmet, 'servico_praia', i.servico_praia,
    'comodidades', i.comodidades, 'detalhes', i.detalhes,
    'distancia_praia', i.distancia_praia, 'descricao', i.descricao,
    'fotos', coalesce((
      select jsonb_agg(jsonb_build_object('url', f.url, 'legenda', f.legenda, 'capa', f.capa, 'ordem', f.ordem) order by f.ordem)
      from public.mare_fotos_imovel f where f.imovel_id = i.id
    ), '[]'::jsonb)
  ) end
  from public.mare_imoveis i
  where i.id = p_imovel_id and i.ativo = true
  limit 1;
$function$;
