create or replace function public.mare_can_view_owner_profile(p_owner_name text)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select public.mare_is_admin()
    or (
      public.mare_can_view_owner_data()
      and exists (
        select 1
        from public.mare_imoveis i
        where lower(btrim(coalesce(i.proprietario,''))) = lower(btrim(coalesce(p_owner_name,'')))
          and public.mare_can_access_imovel(i.id)
      )
    );
$function$;

revoke all on function public.mare_can_view_owner_profile(text) from public;
grant execute on function public.mare_can_view_owner_profile(text) to authenticated;

drop policy if exists mare_owner_profiles_scope on public.mare_owner_profiles;
create policy mare_owner_profiles_scope
  on public.mare_owner_profiles as restrictive for all to authenticated
  using (public.mare_has_bancoimob_access() and public.mare_can_view_owner_profile(owner_name))
  with check (public.mare_has_bancoimob_access() and public.mare_can_view_owner_profile(owner_name));
