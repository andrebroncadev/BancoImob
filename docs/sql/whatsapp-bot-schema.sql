-- BancoImob WhatsApp bot schema.
-- Aplicado no projeto Supabase ctfmuvtvjvlzjiapyrdh.
-- Acesso exclusivo ao backend com service_role.

create table if not exists public.whatsapp_bot_conversations (
  id uuid primary key default gen_random_uuid(),
  conversation_key text not null unique,
  chat_id text not null default '',
  sender_id text not null default '',
  sender_name text not null default '',
  is_group boolean not null default false,
  bot_paused boolean not null default false,
  last_message_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.whatsapp_bot_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.whatsapp_bot_conversations(id) on delete cascade,
  direction text not null check (direction in ('inbound', 'outbound')),
  message text not null,
  rule_id text,
  is_test_message boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists whatsapp_bot_messages_conversation_created_idx
  on public.whatsapp_bot_messages (conversation_id, created_at desc);

create index if not exists whatsapp_bot_conversations_updated_idx
  on public.whatsapp_bot_conversations (updated_at desc);

alter table public.whatsapp_bot_conversations enable row level security;
alter table public.whatsapp_bot_messages enable row level security;

revoke all on table public.whatsapp_bot_conversations from anon, authenticated;
revoke all on table public.whatsapp_bot_messages from anon, authenticated;
grant select, insert, update, delete on table public.whatsapp_bot_conversations to service_role;
grant select, insert, update, delete on table public.whatsapp_bot_messages to service_role;

comment on table public.whatsapp_bot_conversations is
  'Conversas do agente BancoImob conectado ao AutoResponder; acesso exclusivo ao backend.';
comment on table public.whatsapp_bot_messages is
  'Histórico de mensagens do agente BancoImob conectado ao AutoResponder; acesso exclusivo ao backend.';
