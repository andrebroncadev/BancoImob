-- BancoImob: zerar as datas de reservas (aprovado por Andre em 10/12/2026).
-- Faça BACKUP antes de aplicar: no Supabase Dashboard, Table Editor >
-- mare_reservas > exportar CSV (ou pg_dump da tabela). A exclusão é
-- irreversível: apaga reservas, bloqueios e confirmações, com cliente e
-- observação. Não há como recuperar sem o backup.
-- Escopo: SOMENTE mare_reservas. Não toca em mare_precos_imovel,
-- mare_ofertas nem mare_periodos.
-- Depois de zerada, a disponibilidade passa a ser calculada só com as
-- datas buscadas no filtro (a nova lógica do app não usa mais "hoje").
DELETE FROM public.mare_reservas;
