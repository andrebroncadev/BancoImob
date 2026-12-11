-- BancoImob: memória e controle do agente de WhatsApp (Evolution API).
-- APLICAR NO SUPABASE DASHBOARD (SQL Editor). O bot não cria tabelas sozinho.
-- whatsapp_leads guarda o lead qualificado e a trava bot_pausado; whatsapp_mensagens
-- guarda o histórico recente para a IA não perder o fio da conversa.
-- RLS habilitado nas duas, sem policy para anon/authenticated: só o service_role
-- (que bypassa o RLS) toca essas tabelas, pelo webhook e pelo api/whatsapp-control.js
-- — mesmo padrão de mare_owner_profiles.
create table if not exists public.whatsapp_leads (
  telefone text primary key,
  nome text,
  datas_desejadas text,
  qtd_pessoas int,
  orcamento_estimado numeric,
  bot_pausado boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.whatsapp_mensagens (
  id uuid primary key default gen_random_uuid(),
  telefone text not null references public.whatsapp_leads (telefone) on delete cascade,
  role text not null check (role in ('user', 'model')),
  conteudo text not null,
  created_at timestamptz not null default now()
);

alter table public.whatsapp_leads enable row level security;
alter table public.whatsapp_mensagens enable row level security;

create index if not exists whatsapp_mensagens_telefone_created_at_idx
  on public.whatsapp_mensagens (telefone, created_at desc);
