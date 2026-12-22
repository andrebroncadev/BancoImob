-- Perfis são lidos pelo próprio corretor; alterações passam pela API
-- validada por nível, impedindo autoelevação e autoatribuição de permissões.
revoke insert, update on public.mare_broker_profiles from anon, authenticated;
