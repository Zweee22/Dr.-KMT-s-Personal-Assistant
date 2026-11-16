-- Minimal stand-ins for Supabase objects used by 20261116120000_caregiver_help.sql (disposable test DB only).
-- Apply after this file: 20261114120000_app_settings.sql, then 20261116120000_caregiver_help.sql, then caregiver_help.sql.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS; CREATE ROLE supabase_auth_admin NOLOGIN;
CREATE SCHEMA auth; CREATE SCHEMA private;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, is_anonymous boolean NOT NULL DEFAULT false, deleted_at timestamptz, email_confirmed_at timestamptz);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
CREATE TABLE public.profiles (id text PRIMARY KEY, caregiver_id uuid, end_user_auth_id uuid);
CREATE TABLE private.caregiver_accounts (auth_user_id uuid PRIMARY KEY, status text NOT NULL);
CREATE TABLE public.explore_admins (auth_user_id uuid PRIMARY KEY);
CREATE FUNCTION public.is_explore_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.explore_admins WHERE auth_user_id = (SELECT auth.uid())) $$;
GRANT EXECUTE ON FUNCTION public.is_explore_admin() TO authenticated;
-- carer A owns p-a (parent A); carer B owns p-b (parent B); carer S is suspended and owns p-s
INSERT INTO auth.users (id, email, is_anonymous, email_confirmed_at) VALUES
 ('a0000000-0000-0000-0000-00000000000a','carer-a@example.invalid',false,now()),
 ('b0000000-0000-0000-0000-00000000000b','carer-b@example.invalid',false,now()),
 ('50000000-0000-0000-0000-000000000005','carer-s@example.invalid',false,now()),
 ('aaaaaaaa-0000-0000-0000-0000000000aa',null,true,null),
 ('bbbbbbbb-0000-0000-0000-0000000000bb',null,true,null),
 ('55555555-0000-0000-0000-000000000055',null,true,null);
INSERT INTO private.caregiver_accounts VALUES ('a0000000-0000-0000-0000-00000000000a','approved'),('b0000000-0000-0000-0000-00000000000b','approved'),('50000000-0000-0000-0000-000000000005','suspended');
INSERT INTO public.profiles VALUES ('p-a','a0000000-0000-0000-0000-00000000000a','aaaaaaaa-0000-0000-0000-0000000000aa'),('p-b','b0000000-0000-0000-0000-00000000000b','bbbbbbbb-0000-0000-0000-0000000000bb'),('p-s','50000000-0000-0000-0000-000000000005','55555555-0000-0000-0000-000000000055');
