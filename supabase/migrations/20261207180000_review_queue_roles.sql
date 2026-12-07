-- BancoImob: proprietário interno, fila de revisão e permissões por conta.
alter table public.mare_imoveis add column if not exists proprietario text;

create or replace function public.mare_set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists mare_imoveis_set_updated_at on public.mare_imoveis;
create trigger mare_imoveis_set_updated_at before update on public.mare_imoveis
for each row execute function public.mare_set_updated_at();

create table if not exists public.mare_review_dismissals (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 imovel_id uuid not null references public.mare_imoveis(id) on delete cascade,
 dismissed_updated_at timestamptz not null,
 created_at timestamptz not null default now(),
 unique(user_id,imovel_id)
);
alter table public.mare_review_dismissals enable row level security;
revoke all on public.mare_review_dismissals from anon,authenticated;
grant select,insert,update,delete on public.mare_review_dismissals to authenticated;
create policy mare_review_dismissals_select_own on public.mare_review_dismissals for select to authenticated using(user_id=(select auth.uid()));
create policy mare_review_dismissals_insert_own on public.mare_review_dismissals for insert to authenticated with check(user_id=(select auth.uid()));
create policy mare_review_dismissals_update_own on public.mare_review_dismissals for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy mare_review_dismissals_delete_own on public.mare_review_dismissals for delete to authenticated using(user_id=(select auth.uid()));

drop policy if exists mare_fotos_shared_access on public.mare_fotos_imovel;
drop policy if exists mare_precos_shared_access on public.mare_precos_imovel;

create or replace function public.mare_is_admin()
returns boolean language sql stable set search_path = ''
as $$ select lower(coalesce(auth.jwt()->>'email',''))='andrebronca60@gmail.com'; $$;
revoke all on function public.mare_is_admin() from public,anon;
grant execute on function public.mare_is_admin() to authenticated;

do $$
declare t text;
begin
 foreach t in array array['mare_imoveis','mare_fotos_imovel','mare_importacoes','mare_oferta_imoveis','mare_ofertas','mare_periodos','mare_precos_imovel']
 loop
  execute format('drop policy if exists %I on public.%I',t||'_shared_access',t);
  execute format('create policy %I on public.%I for select to authenticated using(true)',t||'_read_authenticated',t);
  execute format('create policy %I on public.%I for insert to authenticated with check(public.mare_is_admin())',t||'_admin_insert',t);
  execute format('create policy %I on public.%I for update to authenticated using(public.mare_is_admin()) with check(public.mare_is_admin())',t||'_admin_update',t);
  execute format('create policy %I on public.%I for delete to authenticated using(public.mare_is_admin())',t||'_admin_delete',t);
 end loop;
end $$;

drop policy if exists "Maré photos authenticated access" on storage.objects;
create policy "Maré photos authenticated read" on storage.objects for select to authenticated using(bucket_id='mare-imoveis');
create policy "Maré photos admin write" on storage.objects for all to authenticated
using(bucket_id='mare-imoveis' and public.mare_is_admin())
with check(bucket_id='mare-imoveis' and public.mare_is_admin());
