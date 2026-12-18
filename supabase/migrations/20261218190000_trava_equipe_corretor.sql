-- BancoImob: trava de acesso — só equipe + corretor criado pelo admin.
-- Decisão do Andre (2026-12-18), preparando o login Google: conta de
-- fora (cadastro público ou Google de fora da equipe) não lê nem grava
-- dado interno, nem chamando a API do Supabase direto com o próprio
-- token. Anúncio público e /creci seguem públicos: eles leem por
-- função security definer / service_role no servidor, não por estas
-- tabelas com token de usuário, e esta trava é só para authenticated.
--
-- COMO APLICAR: rodar este arquivo inteiro no SQL Editor do Supabase
-- (deploy na Vercel NÃO aplica migration). Idempotente: pode rodar de
-- novo sem efeito colateral.
--
-- Desenho: policies RESTRITIVAS (as permissive = true). Policy
-- restritiva intersecta (AND) com as permissivas que já existem em
-- produção, sem precisar conhecer/substituir cada uma — corretor
-- legítimo continua com exatamente o acesso que já tinha, e quem não
-- passa na trava fica com zero acesso às tabelas internas.
-- service_role ignora RLS (endpoints do servidor seguem iguais).

-- Quem passa: 3 e-mails da equipe, ou corretor criado pelo admin
-- (app_metadata.bancoimob_role, que só service_role grava) com perfil
-- em mare_broker_profiles não desativado. Perfil desativado barra
-- mesmo com o papel; papel sem perfil (bootstrap falhou na criação)
-- ainda entra, igual ao cliente (src/main.js) e à API (api/_access.js).
create or replace function public.mare_has_bancoimob_access()
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select case
    when lower(coalesce(auth.jwt() ->> 'email', '')) in (
      'andrebronca@gmail.com',
      'andrebronca60@gmail.com',
      'ericabronca@gmail.com'
    ) then true
    when exists (
      select 1
      from public.mare_broker_profiles p
      where p.user_id = (select auth.uid())
    ) then coalesce((
      select p.is_active
      from public.mare_broker_profiles p
      where p.user_id = (select auth.uid())
    ), true)
    else coalesce(auth.jwt() -> 'app_metadata' ->> 'bancoimob_role', '') <> ''
  end;
$function$;

revoke all on function public.mare_has_bancoimob_access() from public, anon;
grant execute on function public.mare_has_bancoimob_access() to authenticated;

comment on function public.mare_has_bancoimob_access() is
  'Trava BancoImob: true só para os 3 e-mails da equipe ou corretor criado pelo admin (perfil ativo em mare_broker_profiles ou app_metadata.bancoimob_role).';

-- Tabelas internas conhecidas. Só aplica nas que existirem neste
-- banco; tabela nova com dado interno deve entrar nesta lista.
do $$
declare
  t text;
begin
  foreach t in array array[
    'mare_imoveis',
    'mare_fotos_imovel',
    'mare_periodos',
    'mare_precos_imovel',
    'mare_reservas',
    'mare_importacoes',
    'mare_ofertas',
    'mare_oferta_imoveis',
    'mare_owner_profiles',
    'mare_contract_handoffs',
    'mare_contract_property_details',
    'mare_agency_profile',
    'mare_anuncio_eventos',
    'mare_anuncio_refs',
    'mare_acesso_grupos',
    'mare_acesso_grupo_membros',
    'mare_avaliacoes_imovel',
    'mare_review_dismissals',
    'mare_broker_profiles',
    'whatsapp_leads',
    'whatsapp_mensagens'
  ]
  loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I enable row level security', t);
      execute format('drop policy if exists %I on public.%I', t || '_trava_equipe', t);
      execute format(
        'create policy %I on public.%I as restrictive for all to authenticated '
        || 'using (public.mare_has_bancoimob_access()) '
        || 'with check (public.mare_has_bancoimob_access())',
        t || '_trava_equipe', t
      );
    end if;
  end loop;
end $$;

-- Nota: mare_broker_profiles na lista também fecha o auto-cadastro de
-- perfil: conta de fora não consegue mais inserir a própria linha
-- para fingir ser corretor (a policy permissiva de insert continua,
-- mas a restritiva exige equipe/papel do admin antes).
