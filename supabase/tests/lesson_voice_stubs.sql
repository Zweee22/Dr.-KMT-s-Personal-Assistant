-- Extra stand-ins for 20261205120000_lesson_voice.sql (disposable test DB only). NEVER run against Production.
-- Run after caregiver_help_stubs.sql (roles, auth, profiles); adds what lesson_photos and the voice bucket need.
CREATE TABLE public.reference_photos (id text PRIMARY KEY);
INSERT INTO public.reference_photos VALUES ('existing-photo');
CREATE SCHEMA storage;
GRANT USAGE ON SCHEMA storage TO anon, authenticated, service_role;
CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit integer, allowed_mime_types text[]);
CREATE TABLE storage.objects (bucket_id text REFERENCES storage.buckets, name text, PRIMARY KEY (bucket_id, name));
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO anon, authenticated;
-- A broad permissive policy like Supabase projects often have; the voice guards must still block the bucket.
CREATE POLICY fixture_broad_access ON storage.objects FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
-- Supabase's default privileges on new public objects, so the migration's REVOKEs are really tested.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
