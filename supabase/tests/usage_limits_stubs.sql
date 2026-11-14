-- Minimal stand-ins for Supabase objects used by the usage-limit migrations (disposable test DB only).
CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS; CREATE ROLE supabase_auth_admin NOLOGIN;
CREATE SCHEMA auth; CREATE SCHEMA private;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, is_anonymous boolean NOT NULL DEFAULT false, deleted_at timestamptz, email_confirmed_at timestamptz);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
CREATE TABLE public.profiles (id text PRIMARY KEY, caregiver_id uuid, end_user_auth_id uuid);
CREATE TABLE private.approved_caregivers (auth_user_id uuid PRIMARY KEY, enabled boolean NOT NULL DEFAULT true);
CREATE TABLE public.explore_admins (auth_user_id uuid PRIMARY KEY);
CREATE FUNCTION public.is_explore_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.explore_admins WHERE auth_user_id = (SELECT auth.uid())) $$;
GRANT EXECUTE ON FUNCTION public.is_explore_admin() TO authenticated;
-- admin, approved caregiver, two anonymous parents, one stranger
INSERT INTO auth.users (id, email, is_anonymous, email_confirmed_at) VALUES
 ('11111111-1111-1111-1111-111111111111','admin@example.invalid',false,now()),
 ('22222222-2222-2222-2222-222222222222','carer@example.invalid',false,now()),
 ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',null,true,null),
 ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',null,true,null),
 ('cccccccc-cccc-cccc-cccc-cccccccccccc',null,true,null);
INSERT INTO public.explore_admins VALUES ('11111111-1111-1111-1111-111111111111');
INSERT INTO private.approved_caregivers VALUES ('22222222-2222-2222-2222-222222222222', true);
INSERT INTO public.profiles VALUES ('p-a','22222222-2222-2222-2222-222222222222','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),('p-b','22222222-2222-2222-2222-222222222222','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
