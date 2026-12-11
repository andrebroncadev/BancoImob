-- BancoImob: quando preço/data de um imóvel foi atualizado pela última vez.
-- O Andre consulta a disponibilidade (ex.: Réveillon) e precisa saber se a
-- informação é recente ou se deve confirmar com o proprietário.
-- APLICAR NO SUPABASE DASHBOARD (SQL Editor). Sem isso, o app continua
-- funcionando, mas o carimbo fica como "sem atualização registrada" até
-- o primeiro salvamento de preço/data depois da migration.
alter table public.mare_imoveis
  add column if not exists precos_datas_atualizado_em timestamptz;

-- Backfill (só se as tabelas filhas tiverem created_at): a data mais
-- recente entre preços e reservas de cada imóvel. Sem created_at, fica
-- nulo e o app mostra "sem atualização registrada".
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'mare_precos_imovel' and column_name = 'created_at')
     and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'mare_reservas' and column_name = 'created_at') then
    update public.mare_imoveis m
       set precos_datas_atualizado_em = (
         select max(x) from (values
           ((select max(created_at) from public.mare_precos_imovel p where p.imovel_id = m.id)),
           ((select max(created_at) from public.mare_reservas r where r.imovel_id = m.id))
         ) as t(x)
       )
     where precos_datas_atualizado_em is null;
  end if;
end $$;
