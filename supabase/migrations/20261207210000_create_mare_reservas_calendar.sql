create table if not exists public.mare_reservas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  imovel_id uuid not null references public.mare_imoveis(id) on delete cascade,
  data_inicio date not null,
  data_fim date not null,
  status text not null default 'reservado'
    check (status in ('bloqueado','reservado','confirmado','concluido','cancelado')),
  cliente_nome text,
  observacao text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mare_reservas_periodo_check check (data_fim > data_inicio)
);

create index if not exists mare_reservas_imovel_periodo_idx
  on public.mare_reservas (imovel_id, data_inicio, data_fim);

alter table public.mare_reservas enable row level security;
grant select, insert, update, delete on public.mare_reservas to authenticated;

drop policy if exists mare_reservas_read_authenticated on public.mare_reservas;
create policy mare_reservas_read_authenticated
  on public.mare_reservas for select to authenticated using (true);

drop policy if exists mare_reservas_admin_insert on public.mare_reservas;
create policy mare_reservas_admin_insert
  on public.mare_reservas for insert to authenticated with check (public.mare_is_admin());

drop policy if exists mare_reservas_admin_update on public.mare_reservas;
create policy mare_reservas_admin_update
  on public.mare_reservas for update to authenticated
  using (public.mare_is_admin()) with check (public.mare_is_admin());

drop policy if exists mare_reservas_admin_delete on public.mare_reservas;
create policy mare_reservas_admin_delete
  on public.mare_reservas for delete to authenticated using (public.mare_is_admin());

create or replace function public.mare_check_reserva_overlap()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status in ('bloqueado','reservado','confirmado') then
    perform pg_advisory_xact_lock(hashtextextended(new.imovel_id::text, 0));
    if exists (
      select 1 from public.mare_reservas r
      where r.imovel_id = new.imovel_id
        and r.id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid)
        and r.status in ('bloqueado','reservado','confirmado')
        and daterange(r.data_inicio, r.data_fim, '[)')
            && daterange(new.data_inicio, new.data_fim, '[)')
    ) then
      raise exception 'Este imóvel já possui um período reservado ou bloqueado que se sobrepõe às datas informadas.';
    end if;
  end if;
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists mare_reservas_no_overlap on public.mare_reservas;
create trigger mare_reservas_no_overlap
before insert or update on public.mare_reservas
for each row execute function public.mare_check_reserva_overlap();
