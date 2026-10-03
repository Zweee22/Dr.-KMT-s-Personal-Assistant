BEGIN;

-- Supabase Anonymous Auth users are still PostgreSQL role `authenticated`.
-- This nullable mapping is the gate used by every end-user read policy below.
ALTER TABLE public.profiles
  ADD COLUMN end_user_auth_id uuid NULL
    REFERENCES auth.users (id) ON DELETE SET NULL;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_end_user_auth_id_key UNIQUE (end_user_auth_id);

-- Keep access-code verifiers out of profiles and normal client SELECTs.
-- The application must store HMAC-SHA-256(code, server-only secret) here;
-- generate codes with a cryptographic RNG and never store the plaintext code.
CREATE TABLE public.companion_access_codes (
  profile_id text PRIMARY KEY
    REFERENCES public.profiles (id) ON DELETE CASCADE,
  code_verifier bytea NOT NULL UNIQUE
    CHECK (pg_catalog.octet_length(code_verifier) = 32),
  issued_at timestamp with time zone NOT NULL DEFAULT pg_catalog.now(),
  created_at timestamp with time zone NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamp with time zone NOT NULL DEFAULT pg_catalog.now()
);

COMMENT ON TABLE public.companion_access_codes IS
  'Private end-user access-code verifiers. Store only a server-keyed HMAC-SHA-256 verifier; never store plaintext codes.';
COMMENT ON COLUMN public.companion_access_codes.code_verifier IS
  '32-byte HMAC-SHA-256 verifier over a CSPRNG-generated access code, using a dedicated server-only secret.';

CREATE TRIGGER companion_access_codes_updated_at
  BEFORE UPDATE ON public.companion_access_codes
  FOR EACH ROW EXECUTE FUNCTION public.set_care_companion_updated_at();

ALTER TABLE public.companion_access_codes ENABLE ROW LEVEL SECURITY;

-- No browser role may read or change verifier values. Future issuance and
-- redemption must go through narrowly scoped server-side operations.
REVOKE ALL PRIVILEGES ON TABLE public.companion_access_codes
  FROM anon, authenticated, PUBLIC;

-- A mapped end-user Auth identity can read only its own profile row. An
-- anonymous Auth user without this exact mapping sees no profiles.
CREATE POLICY profiles_end_user_select_own
  ON public.profiles
  FOR SELECT TO authenticated
  USING (end_user_auth_id = (SELECT auth.uid()));

CREATE POLICY health_info_end_user_select_own
  ON public.health_info
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = health_info.user_id
         AND profile.end_user_auth_id = (SELECT auth.uid())
    )
  );

CREATE POLICY healthcare_contacts_end_user_select_own
  ON public.healthcare_contacts
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = healthcare_contacts.user_id
         AND profile.end_user_auth_id = (SELECT auth.uid())
    )
  );

CREATE POLICY emergency_contacts_end_user_select_own
  ON public.emergency_contacts
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = emergency_contacts.user_id
         AND profile.end_user_auth_id = (SELECT auth.uid())
    )
  );

CREATE POLICY home_services_end_user_select_own
  ON public.home_services
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = home_services.user_id
         AND profile.end_user_auth_id = (SELECT auth.uid())
    )
  );

CREATE POLICY memories_end_user_select_own
  ON public.memories
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = memories.user_id
         AND profile.end_user_auth_id = (SELECT auth.uid())
    )
  );

CREATE POLICY messages_end_user_select_own
  ON public.messages
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = messages.user_id
         AND profile.end_user_auth_id = (SELECT auth.uid())
    )
  );

CREATE POLICY reference_photos_end_user_select_own
  ON public.reference_photos
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = reference_photos.user_id
         AND profile.end_user_auth_id = (SELECT auth.uid())
    )
  );

-- A mapped end user may read their own private photo objects. Retain a
-- restrictive profile/path boundary and keep object writes caregiver-only.
DROP POLICY care_companion_reference_photos_authenticated_guard
  ON storage.objects;

CREATE POLICY care_companion_reference_photos_authenticated_guard
  ON storage.objects
  AS RESTRICTIVE
  FOR SELECT TO authenticated
  USING (
    bucket_id <> 'care-companion-reference-photos'
    OR (
      storage.objects.name ~ '^[^/]+/[^/]+$'
      AND EXISTS (
        SELECT 1 FROM public.profiles AS profile
         WHERE profile.id = split_part(storage.objects.name, '/', 1)
           AND (
             profile.caregiver_id = (SELECT auth.uid())
             OR profile.end_user_auth_id = (SELECT auth.uid())
           )
      )
    )
  );

CREATE POLICY care_companion_reference_photos_end_user_select
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'care-companion-reference-photos'
    AND storage.objects.name ~ '^[^/]+/[^/]+$'
    AND EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = split_part(storage.objects.name, '/', 1)
         AND profile.end_user_auth_id = (SELECT auth.uid())
    )
  );

-- Preserve the previous restrictive caregiver-only Storage write boundary,
-- including if another permissive Storage policy exists for this bucket.
CREATE POLICY care_companion_reference_photos_update_guard
  ON storage.objects
  AS RESTRICTIVE
  FOR UPDATE TO authenticated
  USING (
    bucket_id <> 'care-companion-reference-photos'
    OR (
      storage.objects.name ~ '^[^/]+/[^/]+$'
      AND EXISTS (
        SELECT 1 FROM public.profiles AS profile
         WHERE profile.id = split_part(storage.objects.name, '/', 1)
           AND profile.caregiver_id = (SELECT auth.uid())
      )
    )
  )
  WITH CHECK (
    bucket_id <> 'care-companion-reference-photos'
    OR (
      storage.objects.name ~ '^[^/]+/[^/]+$'
      AND EXISTS (
        SELECT 1 FROM public.profiles AS profile
         WHERE profile.id = split_part(storage.objects.name, '/', 1)
           AND profile.caregiver_id = (SELECT auth.uid())
      )
    )
  );

CREATE POLICY care_companion_reference_photos_delete_guard
  ON storage.objects
  AS RESTRICTIVE
  FOR DELETE TO authenticated
  USING (
    bucket_id <> 'care-companion-reference-photos'
    OR (
      storage.objects.name ~ '^[^/]+/[^/]+$'
      AND EXISTS (
        SELECT 1 FROM public.profiles AS profile
         WHERE profile.id = split_part(storage.objects.name, '/', 1)
           AND profile.caregiver_id = (SELECT auth.uid())
      )
    )
  );

COMMIT;
