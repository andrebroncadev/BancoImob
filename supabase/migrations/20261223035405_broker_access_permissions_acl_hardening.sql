-- Explicitly revoke pre-existing direct grants to anon on the broker permission RPCs.
-- PUBLIC revocation alone does not remove grants previously made directly to anon.
revoke all on function public.mare_can_access_imovel(uuid) from anon;
revoke all on function public.mare_can_view_calendar() from anon;
revoke all on function public.mare_can_view_owner_data() from anon;
revoke all on function public.mare_can_view_prices() from anon;
revoke all on function public.mare_get_imoveis_completos() from anon;

grant execute on function public.mare_can_access_imovel(uuid) to authenticated;
grant execute on function public.mare_can_view_calendar() to authenticated;
grant execute on function public.mare_can_view_owner_data() to authenticated;
grant execute on function public.mare_can_view_prices() to authenticated;
grant execute on function public.mare_get_imoveis_completos() to authenticated;
