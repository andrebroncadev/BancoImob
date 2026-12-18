-- Origem da etiqueta de cômodo da foto: 'ia' (classificação automática)
-- ou 'manual' (correção do corretor, que vence a automática).
-- Idempotente e opcional: o código grava só `ambiente` se a coluna
-- ainda não existir, e só etiqueta foto sem ambiente.
alter table public.mare_fotos_imovel
  add column if not exists ambiente_fonte text;
