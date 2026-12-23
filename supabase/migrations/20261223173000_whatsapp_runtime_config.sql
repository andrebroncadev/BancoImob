create table if not exists public.whatsapp_runtime_config (
  id text primary key default 'primary' check (id = 'primary'),
  waha_api_url text not null,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

alter table public.whatsapp_runtime_config enable row level security;
revoke all on public.whatsapp_runtime_config from anon, authenticated;
grant all on public.whatsapp_runtime_config to service_role;

insert into public.whatsapp_runtime_config (id, waha_api_url, updated_at)
values ('primary', 'https://metadata-damaged-leaves-taken.trycloudflare.com', now())
on conflict (id) do update
set waha_api_url = excluded.waha_api_url,
    updated_at = now();
