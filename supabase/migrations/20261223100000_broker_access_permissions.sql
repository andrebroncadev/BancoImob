-- Ajusta os níveis de corretor: mínimo (anúncios atribuídos + calendário),
-- médio (todos os anúncios + calendário) e máximo (acesso operacional completo).
-- Dados internos dos imóveis não são expostos aos níveis mínimo/médio.

create or replace function public.mare_can_access_imovel(p_imovel_id uuid)
returns boolean
language sql stable security definer
set search_path to ''
as $function$
  select public.mare_is_admin()
    or coalesce((
      select p.access_level
      from public.mare_broker_profiles p
      where p.user_id = (select auth.uid())
    ), 'maximo') in ('intermediario','maximo')
    or (
      coalesce((
        select p.access_level
        from public.mare_broker_profiles p
        where p.user_id = (select auth.uid())
      ), 'maximo') = 'minimo'
      and exists (
        select 1 from public.mare_broker_home_access a
        where a.broker_user_id = (select auth.uid())
          and a.imovel_id = p_imovel_id
      )
    );
$function$;

create or replace function public.mare_can_view_calendar()
returns boolean
language sql stable security definer
set search_path to ''
as $function$
  select public.mare_is_admin()
    or coalesce((
      select p.access_level
      from public.mare_broker_profiles p
      where p.user_id = (select auth.uid())
    ), 'maximo') in ('minimo','intermediario','maximo');
$function$;

create or replace function public.mare_can_view_owner_data()
returns boolean
language sql stable security definer
set search_path to ''
as $function$
  select public.mare_is_admin()
    or coalesce((
      select p.access_level
      from public.mare_broker_profiles p
      where p.user_id = (select auth.uid())
    ), 'maximo') = 'maximo';
$function$;

create or replace function public.mare_can_view_prices()
returns boolean
language sql stable security definer
set search_path to ''
as $function$
  select public.mare_is_admin()
    or coalesce((
      select p.access_level
      from public.mare_broker_profiles p
      where p.user_id = (select auth.uid())
    ), 'maximo') = 'maximo';
$function$;

revoke all on function public.mare_can_access_imovel(uuid) from public;
revoke all on function public.mare_can_view_calendar() from public;
revoke all on function public.mare_can_view_owner_data() from public;
revoke all on function public.mare_can_view_prices() from public;
grant execute on function public.mare_can_access_imovel(uuid) to authenticated;
grant execute on function public.mare_can_view_calendar() to authenticated;
grant execute on function public.mare_can_view_owner_data() to authenticated;
grant execute on function public.mare_can_view_prices() to authenticated;

-- A tabela completa deixa de ser consultável diretamente pelos corretores.
-- Mínimo/médio usam a view com whitelist; máximo/ADM usam RPC protegido.
create or replace view public.mare_imoveis_publicos
with (security_barrier = true)
as
select
  i.id, i.codigo, i.titulo, i.bairro, i.cidade, i.uf,
  i.capacidade, i.dormitorios, i.suites, i.camas,
  i.piscina, i.churrasqueira, i.area_gourmet, i.servico_praia,
  i.distancia_praia, i.descricao, i.disponibilidade_status,
  i.ativo, i.created_at, i.updated_at, i.comodidades,
  jsonb_strip_nulls(jsonb_build_object(
    'banheiros', i.detalhes->'banheiros',
    'area_m2', i.detalhes->'area_m2',
    'camas', i.detalhes->'camas',
    'vaga_garagem', i.detalhes->'vaga_garagem',
    'vagas', i.detalhes->'vagas',
    'tipo_imovel', i.detalhes->'tipo_imovel',
    'ar_condicionado', i.detalhes->'ar_condicionado',
    'wifi', i.detalhes->'wifi',
    'pet_friendly', i.detalhes->'pet_friendly',
    'piscina_privativa', i.detalhes->'piscina_privativa',
    'cozinha_equipada', i.detalhes->'cozinha_equipada',
    'maquina_lavar', i.detalhes->'maquina_lavar',
    'sala_jogos', i.detalhes->'sala_jogos',
    'berco_infantil', i.detalhes->'berco_infantil',
    'varanda', i.detalhes->'varanda',
    'sacada', i.detalhes->'sacada',
    'vista_mar', i.detalhes->'vista_mar',
    'checkin', i.detalhes->'checkin',
    'checkout', i.detalhes->'checkout',
    'jacuzzi', i.detalhes->'jacuzzi',
    'condominio_fechado', i.detalhes->'condominio_fechado'
  )) as detalhes
from public.mare_imoveis i
where public.mare_has_bancoimob_access()
  and public.mare_can_access_imovel(i.id);

create or replace function public.mare_get_imoveis_completos()
returns setof public.mare_imoveis
language sql stable security definer
set search_path to ''
as $function$
  select i.*
  from public.mare_imoveis i
  where public.mare_has_bancoimob_access()
    and (
      public.mare_is_admin()
      or coalesce((
        select p.access_level from public.mare_broker_profiles p
        where p.user_id = (select auth.uid())
      ), 'maximo') = 'maximo'
    )
  order by i.created_at desc;
$function$;

revoke all on function public.mare_get_imoveis_completos() from public;
grant execute on function public.mare_get_imoveis_completos() to authenticated;
grant select on public.mare_imoveis_publicos to authenticated;

-- Lista mínima de imóveis para o calendário geral. Ela não concede acesso
-- ao anúncio completo nem revela apelido, proprietário, detalhes ou valores.
create or replace view public.mare_imoveis_calendario_publico
with (security_barrier = true)
as
select i.id, i.titulo, i.bairro, i.cidade, i.uf,
       i.capacidade, i.dormitorios, i.suites, i.distancia_praia,
       i.ativo, i.created_at
from public.mare_imoveis i
where public.mare_has_bancoimob_access()
  and public.mare_can_view_calendar()
  and i.ativo is distinct from false;

grant select on public.mare_imoveis_calendario_publico to authenticated;
revoke select on public.mare_imoveis from public, anon, authenticated;
grant select (id, ativo) on public.mare_imoveis to authenticated;

-- Preços nunca são liberados apenas por ter acesso ao calendário.
drop policy if exists mare_precos_imovel_scope_broker on public.mare_precos_imovel;
create policy mare_precos_imovel_scope_broker
  on public.mare_precos_imovel as restrictive for all to authenticated
  using (
    public.mare_has_bancoimob_access()
    and public.mare_can_view_prices()
    and public.mare_can_access_imovel(imovel_id)
  )
  with check (
    public.mare_has_bancoimob_access()
    and public.mare_can_view_prices()
    and public.mare_can_access_imovel(imovel_id)
  );

drop policy if exists mare_precos_imovel_maximo_insert on public.mare_precos_imovel;
create policy mare_precos_imovel_maximo_insert
  on public.mare_precos_imovel for insert to authenticated
  with check (public.mare_can_view_prices() and public.mare_can_access_imovel(imovel_id));
drop policy if exists mare_precos_imovel_maximo_update on public.mare_precos_imovel;
create policy mare_precos_imovel_maximo_update
  on public.mare_precos_imovel for update to authenticated
  using (public.mare_can_view_prices() and public.mare_can_access_imovel(imovel_id))
  with check (public.mare_can_view_prices() and public.mare_can_access_imovel(imovel_id));
drop policy if exists mare_precos_imovel_maximo_delete on public.mare_precos_imovel;
create policy mare_precos_imovel_maximo_delete
  on public.mare_precos_imovel for delete to authenticated
  using (public.mare_can_view_prices() and public.mare_can_access_imovel(imovel_id));

-- Calendário geral sem dados do hóspede ou identificadores internos.
revoke select on public.mare_reservas_calendario from public, anon, authenticated;
create or replace view public.mare_reservas_calendario_publico
with (security_barrier = true)
as
select imovel_id, data_inicio, data_fim, status
from public.mare_reservas
where public.mare_has_bancoimob_access()
  and public.mare_can_view_calendar();

grant select on public.mare_reservas_calendario_publico to authenticated;

-- A tabela legada de períodos contém observações internas e não é a fonte
-- do calendário simplificado. Mínimo/médio usam apenas mare_reservas_calendario.
drop policy if exists mare_periodos_calendar_scope on public.mare_periodos;
create policy mare_periodos_calendar_scope
  on public.mare_periodos as restrictive for all to authenticated
  using (public.mare_has_bancoimob_access() and public.mare_can_view_prices())
  with check (public.mare_has_bancoimob_access() and public.mare_can_view_prices());

-- Máximo pode operar preços e períodos; mínimo/médio permanecem somente leitura.
drop policy if exists mare_reservas_maximo_insert on public.mare_reservas;
create policy mare_reservas_maximo_insert
  on public.mare_reservas for insert to authenticated
  with check (public.mare_can_view_prices() and public.mare_can_access_imovel(imovel_id));
drop policy if exists mare_reservas_maximo_update on public.mare_reservas;
create policy mare_reservas_maximo_update
  on public.mare_reservas for update to authenticated
  using (public.mare_can_view_prices() and public.mare_can_access_imovel(imovel_id))
  with check (public.mare_can_view_prices() and public.mare_can_access_imovel(imovel_id));
drop policy if exists mare_reservas_maximo_delete on public.mare_reservas;
create policy mare_reservas_maximo_delete
  on public.mare_reservas for delete to authenticated
  using (public.mare_can_view_prices() and public.mare_can_access_imovel(imovel_id));
