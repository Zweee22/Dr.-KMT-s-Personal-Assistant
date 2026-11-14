-- Minimal stand-ins for Supabase objects used by 20261114120000_app_settings.sql (disposable test DB only).
CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth; CREATE SCHEMA private;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
CREATE TABLE public.explore_admins (auth_user_id uuid PRIMARY KEY);
CREATE FUNCTION public.is_explore_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.explore_admins WHERE auth_user_id = (SELECT auth.uid())) $$;
GRANT EXECUTE ON FUNCTION public.is_explore_admin() TO authenticated;
INSERT INTO auth.users VALUES ('11111111-1111-1111-1111-111111111111','admin@example.invalid'),('22222222-2222-2222-2222-222222222222','carer@example.invalid');
INSERT INTO public.explore_admins VALUES ('11111111-1111-1111-1111-111111111111');
