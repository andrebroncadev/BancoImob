-- BancoImob: quando preço/data de um imóvel foi atualizado pela última vez.
-- O Andre consulta a disponibilidade (ex.: Réveillon) e precisa saber se a
-- informação é recente ou se deve confirmar com o proprietário.
-- APLICAR NO SUPABASE DASHBOARD (SQL Editor). Sem isso, o app continua
-- funcionando, mas o carimbo fica como "sem atualização registrada" até
-- o primeiro salvamento de preço/data depois da migration.
-- Sem backfill, por decisão do Andre: as tabelas de preços/reservas serão
-- zeradas e os dados readicionados manualmente pelo front-end; o carimbo
-- vale a partir do primeiro salvamento de preço/data depois da migration.
alter table public.mare_imoveis
  add column if not exists precos_datas_atualizado_em timestamptz;
