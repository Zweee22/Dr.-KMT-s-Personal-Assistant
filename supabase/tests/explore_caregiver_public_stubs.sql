-- Stand-ins for 20261213120000_explore_caregiver_public.sql on a plain postgres:16 (disposable test DB only). NEVER run against Production.
-- Order: this file → the migration → explore_caregiver_public.sql. Expect "NOTICE: explore_caregiver_public tests passed".
CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA auth; CREATE SCHEMA private;
CREATE TABLE auth.users (id uuid PRIMARY KEY, is_anonymous boolean NOT NULL DEFAULT false,
  email_confirmed_at timestamptz DEFAULT now(), deleted_at timestamptz);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
CREATE TABLE private.caregiver_accounts (auth_user_id uuid PRIMARY KEY REFERENCES auth.users, display_name text NOT NULL, status text NOT NULL);
CREATE TABLE public.explore_private_editions (id uuid PRIMARY KEY, course_id text NOT NULL, owner_id uuid NOT NULL,
  version integer NOT NULL, language text NOT NULL, state text NOT NULL, content jsonb NOT NULL);
CREATE FUNCTION public.is_explore_admin() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT current_setting('test.admin', true) = 'on' $$;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
