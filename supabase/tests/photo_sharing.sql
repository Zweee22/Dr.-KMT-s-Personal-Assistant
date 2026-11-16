-- Disposable acceptance test for 20261117090000_photo_sharing.sql. NEVER run against Production.
-- Order: caregiver_help_stubs.sql → the stub lines below → 20261117090000_photo_sharing → the SELECTs below.
CREATE TABLE public.reference_photos (id text PRIMARY KEY, user_id text NOT NULL REFERENCES public.profiles(id), name text NOT NULL);
INSERT INTO public.profiles (id, caregiver_id) VALUES ('p1', '00000000-0000-4000-8000-000000000001');
INSERT INTO public.reference_photos VALUES ('existing-photo', 'p1', 'Router');
-- (apply the migration here)
SELECT
  (SELECT share_group IS NULL FROM public.reference_photos WHERE id = 'existing-photo') AS existing_photo_unshared,
  (SELECT lesson_photos FROM public.profiles WHERE id = 'p1') AS existing_profile_switch_on,
  has_column_privilege('authenticated', 'public.profiles', 'lesson_photos', 'SELECT') AS can_select_switch,
  has_column_privilege('authenticated', 'public.profiles', 'lesson_photos', 'UPDATE') AS can_update_switch,
  has_column_privilege('anon', 'public.profiles', 'lesson_photos', 'UPDATE') AS anon_can_update_expect_false,
  (SELECT count(*) FROM pg_indexes WHERE indexname = 'reference_photos_share_group_idx') = 1 AS group_index;
