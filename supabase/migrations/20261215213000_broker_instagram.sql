alter table public.mare_broker_profiles
  add column if not exists instagram_handle text,
  add column if not exists instagram_url text;

comment on column public.mare_broker_profiles.instagram_handle is
  'Nome de usuário do Instagram do corretor, sem o @.';
comment on column public.mare_broker_profiles.instagram_url is
  'Link público do Instagram do corretor.';
