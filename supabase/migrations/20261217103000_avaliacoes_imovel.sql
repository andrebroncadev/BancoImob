-- Avaliações/comentários de visitantes no anúncio público.
-- Nota de 1 a 10 (vira estrelas na exibição) + textinho opcional.
create table if not exists public.mare_avaliacoes_imovel (
  id uuid primary key default gen_random_uuid(),
  imovel_id uuid not null,
  nota integer not null check (nota >= 1 and nota <= 10),
  comentario text check (comentario is null or char_length(comentario) <= 600),
  nome text check (nome is null or char_length(nome) <= 60),
  visitor_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists mare_avaliacoes_imovel_idx
  on public.mare_avaliacoes_imovel (imovel_id, created_at desc);
alter table public.mare_avaliacoes_imovel enable row level security;
