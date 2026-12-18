-- Moderação das avaliações do anúncio: avaliação nova entra pendente e
-- só aparece (média, estrelas e comentários) após aprovação do
-- corretor dono do imóvel ou do admin. As que já estavam públicas
-- ficam aprovadas pelo default.
alter table public.mare_avaliacoes_imovel
  add column if not exists status text not null default 'aprovado';
alter table public.mare_avaliacoes_imovel
  drop constraint if exists mare_avaliacoes_imovel_status_check;
alter table public.mare_avaliacoes_imovel
  add constraint mare_avaliacoes_imovel_status_check
  check (status in ('pendente', 'aprovado', 'recusado'));
create index if not exists mare_avaliacoes_imovel_status_idx
  on public.mare_avaliacoes_imovel (imovel_id, status, created_at desc);
