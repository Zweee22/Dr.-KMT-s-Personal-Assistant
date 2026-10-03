BEGIN;

-- Caregivers retain only the profile columns used by current profile creation
-- and editing flows. The mapping column is reserved for trusted server paths.
REVOKE INSERT, UPDATE ON TABLE public.profiles
  FROM authenticated;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.profiles
  FROM anon;

GRANT INSERT (
  id,
  caregiver_id,
  name,
  preferred_name,
  date_of_birth,
  gender,
  language,
  other_languages,
  notes
)
ON TABLE public.profiles TO authenticated;

GRANT UPDATE (
  name,
  preferred_name,
  date_of_birth,
  gender,
  language,
  other_languages,
  notes
)
ON TABLE public.profiles TO authenticated;

COMMIT;
