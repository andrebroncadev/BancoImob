create table if not exists public.mare_contract_property_details (
  imovel_id uuid primary key references public.mare_imoveis(id) on delete cascade,
  cep text,
  logradouro text,
  numero text,
  complemento text,
  condominio text,
  cidade text,
  uf text,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.mare_contract_property_details enable row level security;
grant select, insert, update, delete on public.mare_contract_property_details to authenticated;
create policy "mare_contract_property_details_admin_select"
  on public.mare_contract_property_details for select to authenticated
  using (public.mare_is_admin());
create policy "mare_contract_property_details_admin_insert"
  on public.mare_contract_property_details for insert to authenticated
  with check (public.mare_is_admin());
create policy "mare_contract_property_details_admin_update"
  on public.mare_contract_property_details for update to authenticated
  using (public.mare_is_admin()) with check (public.mare_is_admin());
create policy "mare_contract_property_details_admin_delete"
  on public.mare_contract_property_details for delete to authenticated
  using (public.mare_is_admin());