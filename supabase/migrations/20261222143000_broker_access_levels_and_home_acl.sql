alter table public.mare_broker_profiles
  add column if not exists access_level text not null default 'maximo',
  add column if not exists can_view_owner_data boolean not null default true;

alter table public.mare_broker_profiles
  drop constraint if exists mare_broker_profiles_access_level_check;
alter table public.mare_broker_profiles
  add constraint mare_broker_profiles_access_level_check
  check (access_level in ('minimo','intermediario','maximo'));

create table if not exists public.mare_broker_home_access (
  broker_user_id uuid not null references auth.users(id) on delete cascade,
  imovel_id uuid not null references public.mare_imoveis(id) on delete cascade,
  assigned_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (broker_user_id, imovel_id)
);

alter table public.mare_broker_home_access enable row level security;
revoke all on public.mare_broker_home_access from anon, authenticated;
grant all on public.mare_broker_home_access to service_role;

create or replace function public.mare_can_access_imovel(p_imovel_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select public.mare_is_admin()
    or exists (
      select 1
      from public.mare_imoveis i
      where i.id = p_imovel_id
        and i.user_id = (select auth.uid())
        and coalesce((
          select p.access_level
          from public.mare_broker_profiles p
          where p.user_id = (select auth.uid())
        ), 'maximo') in ('intermediario','maximo')
    )
    or exists (
      select 1
      from public.mare_broker_home_access a
      where a.broker_user_id = (select auth.uid())
        and a.imovel_id = p_imovel_id
    );
$function$;

create or replace function public.mare_can_view_owner_data()
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select public.mare_is_admin()
    or coalesce((
      select p.can_view_owner_data
      from public.mare_broker_profiles p
      where p.user_id = (select auth.uid())
    ), false);
$function$;

create or replace function public.mare_can_view_calendar()
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select public.mare_is_admin()
    or coalesce((
      select p.access_level in ('intermediario','maximo')
      from public.mare_broker_profiles p
      where p.user_id = (select auth.uid())
    ), false);
$function$;

create or replace function public.mare_can_view_reservation_details()
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select public.mare_is_admin()
    or coalesce((
      select p.access_level = 'maximo'
      from public.mare_broker_profiles p
      where p.user_id = (select auth.uid())
    ), false);
$function$;

revoke all on function public.mare_can_access_imovel(uuid) from public;
revoke all on function public.mare_can_view_owner_data() from public;
revoke all on function public.mare_can_view_calendar() from public;
revoke all on function public.mare_can_view_reservation_details() from public;
grant execute on function public.mare_can_access_imovel(uuid) to authenticated;
grant execute on function public.mare_can_view_owner_data() to authenticated;
grant execute on function public.mare_can_view_calendar() to authenticated;
grant execute on function public.mare_can_view_reservation_details() to authenticated;

drop policy if exists mare_imoveis_scope_broker on public.mare_imoveis;
create policy mare_imoveis_scope_broker
  on public.mare_imoveis as restrictive for all to authenticated
  using (public.mare_has_bancoimob_access() and public.mare_can_access_imovel(id))
  with check (public.mare_has_bancoimob_access() and public.mare_can_access_imovel(id));

drop policy if exists mare_fotos_imovel_scope_broker on public.mare_fotos_imovel;
create policy mare_fotos_imovel_scope_broker
  on public.mare_fotos_imovel as restrictive for all to authenticated
  using (public.mare_has_bancoimob_access() and public.mare_can_access_imovel(imovel_id))
  with check (public.mare_has_bancoimob_access() and public.mare_can_access_imovel(imovel_id));

drop policy if exists mare_precos_imovel_scope_broker on public.mare_precos_imovel;
create policy mare_precos_imovel_scope_broker
  on public.mare_precos_imovel as restrictive for all to authenticated
  using (public.mare_has_bancoimob_access() and public.mare_can_view_calendar() and public.mare_can_access_imovel(imovel_id))
  with check (public.mare_has_bancoimob_access() and public.mare_can_view_calendar() and public.mare_can_access_imovel(imovel_id));

drop policy if exists mare_periodos_calendar_scope on public.mare_periodos;
create policy mare_periodos_calendar_scope
  on public.mare_periodos as restrictive for all to authenticated
  using (public.mare_has_bancoimob_access() and public.mare_can_view_calendar())
  with check (public.mare_has_bancoimob_access() and public.mare_can_view_calendar());

drop policy if exists mare_reservas_scope_broker on public.mare_reservas;
create policy mare_reservas_scope_broker
  on public.mare_reservas as restrictive for all to authenticated
  using (public.mare_has_bancoimob_access() and public.mare_can_view_calendar() and public.mare_can_access_imovel(imovel_id))
  with check (public.mare_has_bancoimob_access() and public.mare_can_view_calendar() and public.mare_can_access_imovel(imovel_id));

drop policy if exists mare_reservas_detail_scope on public.mare_reservas;
create policy mare_reservas_detail_scope
  on public.mare_reservas as restrictive for select to authenticated
  using (public.mare_can_view_reservation_details());

drop policy if exists mare_owner_profiles_scope on public.mare_owner_profiles;
create policy mare_owner_profiles_scope
  on public.mare_owner_profiles as restrictive for all to authenticated
  using (public.mare_has_bancoimob_access() and public.mare_can_view_owner_data())
  with check (public.mare_has_bancoimob_access() and public.mare_can_view_owner_data());

create or replace view public.mare_reservas_calendario
with (security_barrier = true)
as
select id, user_id, imovel_id, data_inicio, data_fim, status, created_at, updated_at
from public.mare_reservas
where public.mare_can_view_calendar()
  and public.mare_can_access_imovel(imovel_id);

grant select on public.mare_reservas_calendario to authenticated;
