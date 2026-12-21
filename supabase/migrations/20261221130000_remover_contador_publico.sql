-- A contagem pública foi desativada. Mantém o histórico existente.
drop trigger if exists mare_public_view_count on public.mare_anuncio_eventos;
drop function if exists public.mare_count_public_view();
drop index if exists public.mare_eventos_public_view_idx;
