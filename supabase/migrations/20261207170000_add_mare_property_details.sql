-- Campos estruturados para cadastro e busca de imóveis de temporada.
alter table public.mare_imoveis
  add column if not exists detalhes jsonb not null default '{}'::jsonb;

create index if not exists mare_imoveis_detalhes_gin_idx
  on public.mare_imoveis using gin (detalhes);
