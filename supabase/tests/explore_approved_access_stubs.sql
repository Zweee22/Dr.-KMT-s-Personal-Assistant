-- Empty, disposable PostgreSQL database only. Supplies pre-repository/Supabase
-- dependencies so the actual Explore and caregiver-lifecycle migrations can run.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE ROLE supabase_auth_admin NOLOGIN;
CREATE SCHEMA auth;
CREATE SCHEMA storage;
CREATE SCHEMA private;
CREATE TABLE auth.users (
  id uuid PRIMARY KEY, aud text, role text, email text, email_confirmed_at timestamptz,
  is_anonymous boolean, deleted_at timestamptz, raw_user_meta_data jsonb,
  created_at timestamptz DEFAULT now()
);
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$
  SELECT coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;
$$;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT (auth.jwt()->>'sub')::uuid;
$$;
GRANT USAGE ON SCHEMA auth, storage TO anon, authenticated, service_role;
CREATE TABLE storage.buckets (
  id text PRIMARY KEY, name text, public boolean, file_size_limit integer, allowed_mime_types text[]
);
CREATE TABLE storage.objects (bucket_id text REFERENCES storage.buckets, name text, PRIMARY KEY (bucket_id, name));
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON storage.objects TO anon, authenticated;
CREATE TABLE public.profiles (id text PRIMARY KEY, caregiver_id uuid, end_user_auth_id uuid, family_id uuid);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.profiles TO authenticated;
CREATE POLICY fixture_profile_mapping ON public.profiles TO authenticated USING (
  CASE WHEN (auth.jwt()->>'is_anonymous')::boolean IS TRUE THEN end_user_auth_id = auth.uid()
  ELSE caregiver_id = auth.uid() END
);
CREATE TABLE private.approved_caregivers (email text PRIMARY KEY, auth_user_id uuid UNIQUE, enabled boolean DEFAULT true);
CREATE TABLE private.companion_daily_ai_usage (profile_id text);
-- Unrelated tables referenced by the existing lifecycle migration's policy loop.
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['health_info','messages','memories','healthcare_contacts','emergency_contacts','home_services',
    'reference_photos','medication_schedules','medication_schedule_versions','medication_occurrences',
    'medication_acknowledgment_events','medication_time_resolution_events'] LOOP
    EXECUTE format('CREATE TABLE public.%I (id text PRIMARY KEY)',t);
  END LOOP;
END $$;
