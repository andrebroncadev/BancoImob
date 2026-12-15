-- BancoImob: perfil individual de cada corretor para os anúncios públicos.
-- Não altera perfis antigos nem dados dos imóveis.

create table if not exists public.mare_broker_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  whatsapp text not null default '',
  creci text not null default '',
  photo_url text,
  updated_at timestamptz not null default now()
);

alter table public.mare_broker_profiles enable row level security;
revoke all on public.mare_broker_profiles from anon, authenticated;
grant select, insert, update on public.mare_broker_profiles to authenticated;

drop policy if exists "Broker can read own profile" on public.mare_broker_profiles;
create policy "Broker can read own profile"
  on public.mare_broker_profiles for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Broker can create own profile" on public.mare_broker_profiles;
create policy "Broker can create own profile"
  on public.mare_broker_profiles for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Broker can update own profile" on public.mare_broker_profiles;
create policy "Broker can update own profile"
  on public.mare_broker_profiles for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Dados profissionais iniciais das contas já cadastradas.
-- O telefone do André é o número atualmente salvo no perfil legado.
insert into public.mare_broker_profiles (user_id, display_name, whatsapp, creci)
select id, 'Érica Bronca', '5512981235534', '199167-F'
from auth.users
where lower(email) = 'ericabronca@gmail.com'
on conflict (user_id) do update
set display_name = excluded.display_name,
    whatsapp = excluded.whatsapp,
    creci = excluded.creci,
    updated_at = now();

insert into public.mare_broker_profiles (user_id, display_name, whatsapp, creci)
select id, 'André Bronca', '5512988806488', '327982-F'
from auth.users
where lower(email) in ('andrebronca@gmail.com', 'andrebronca60@gmail.com')
on conflict (user_id) do update
set display_name = excluded.display_name,
    whatsapp = excluded.whatsapp,
    creci = excluded.creci,
    updated_at = now();

-- Bucket público apenas para leitura das fotos de perfil; escrita restrita
-- ao diretório cujo primeiro segmento é o ID da própria conta.
insert into storage.buckets (id, name, public)
values ('broker-profiles', 'broker-profiles', true)
on conflict (id) do update set public = true;

drop policy if exists "Broker profile photos public read" on storage.objects;
create policy "Broker profile photos public read"
  on storage.objects for select to public
  using (bucket_id = 'broker-profiles');

drop policy if exists "Broker can upload own profile photo" on storage.objects;
create policy "Broker can upload own profile photo"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'broker-profiles'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Broker can update own profile photo" on storage.objects;
create policy "Broker can update own profile photo"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'broker-profiles'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'broker-profiles'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create or replace function public.mare_public_listing(p_imovel_id uuid)
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select case when i.id is null then null else jsonb_build_object(
    'id', i.id,
    'titulo', i.titulo,
    'bairro', i.bairro,
    'cidade', i.cidade,
    'uf', i.uf,
    'capacidade', i.capacidade,
    'dormitorios', i.dormitorios,
    'suites', i.suites,
    'camas', i.camas,
    'piscina', i.piscina,
    'churrasqueira', i.churrasqueira,
    'area_gourmet', i.area_gourmet,
    'servico_praia', i.servico_praia,
    'comodidades', i.comodidades,
    'detalhes', i.detalhes,
    'distancia_praia', i.distancia_praia,
    'descricao', i.descricao,
    'corretor', (
      select jsonb_build_object(
        'nome', p.display_name,
        'whatsapp', p.whatsapp,
        'creci', p.creci,
        'foto_url', p.photo_url
      )
      from public.mare_broker_profiles p
      where p.user_id = i.user_id
    ),
    'fotos', coalesce((
      select jsonb_agg(jsonb_build_object('url', f.url, 'legenda', f.legenda, 'capa', f.capa, 'ordem', f.ordem) order by f.ordem)
      from public.mare_fotos_imovel f where f.imovel_id = i.id
    ), '[]'::jsonb)
  ) end
  from public.mare_imoveis i
  where i.id = p_imovel_id and i.ativo = true
  limit 1;
$function$;
