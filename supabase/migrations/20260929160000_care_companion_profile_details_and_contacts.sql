BEGIN;

-- Add only the new profile detail. `language` remains the primary language;
-- additional languages are stored as a nullable array.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS other_languages text[];

-- Retain the legacy generic columns and their values. New structured health
-- notes go here; healthcare and emergency contacts have dedicated tables.
ALTER TABLE public.health_info
  ADD COLUMN IF NOT EXISTS medical_notes text;

CREATE TABLE public.healthcare_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL
    REFERENCES public.profiles (id) ON DELETE CASCADE,
  type text NOT NULL
    CHECK (type IN ('family_doctor', 'specialist', 'pharmacy')),
  name text NOT NULL,
  specialty text,
  organization_name text,
  phone text,
  address text,
  notes text,
  created_at timestamp without time zone NOT NULL DEFAULT now(),
  updated_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE INDEX healthcare_contacts_user_id_idx
  ON public.healthcare_contacts (user_id);

CREATE TABLE public.emergency_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL
    REFERENCES public.profiles (id) ON DELETE CASCADE,
  name text NOT NULL,
  relationship text,
  phone text,
  alternative_phone text,
  notes text,
  created_at timestamp without time zone NOT NULL DEFAULT now(),
  updated_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE INDEX emergency_contacts_user_id_idx
  ON public.emergency_contacts (user_id);

CREATE TABLE public.home_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL UNIQUE
    REFERENCES public.profiles (id) ON DELETE CASCADE,
  home_address text,
  home_type text,
  floor text,
  has_elevator boolean,
  home_notes text,
  internet_provider text,
  internet_service_phone text,
  wifi_network_name text,
  wifi_password text,
  electricity_provider text,
  electricity_service_phone text,
  electricity_notes text,
  gas_provider text,
  gas_service_phone text,
  gas_notes text,
  water_provider text,
  water_service_phone text,
  water_notes text,
  notes text,
  created_at timestamp without time zone NOT NULL DEFAULT now(),
  updated_at timestamp without time zone NOT NULL DEFAULT now()
);

-- The UNIQUE constraint above creates the user_id index required for this
-- one-to-one table.

CREATE TABLE public.reference_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL
    REFERENCES public.profiles (id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  location text,
  storage_path text NOT NULL,
  created_at timestamp without time zone NOT NULL DEFAULT now(),
  updated_at timestamp without time zone NOT NULL DEFAULT now(),
  CONSTRAINT reference_photos_storage_path_profile_check
    CHECK (
      user_id <> ''
      AND storage_path ~ '^[^/]+/[^/]+$'
      AND split_part(storage_path, '/', 1) = user_id
    )
);

CREATE INDEX reference_photos_user_id_idx
  ON public.reference_photos (user_id);

-- Keep updated_at current for edits to the new caregiver-managed records.
CREATE FUNCTION public.set_care_companion_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$function$;

CREATE TRIGGER healthcare_contacts_updated_at
  BEFORE UPDATE ON public.healthcare_contacts
  FOR EACH ROW EXECUTE FUNCTION public.set_care_companion_updated_at();

CREATE TRIGGER emergency_contacts_updated_at
  BEFORE UPDATE ON public.emergency_contacts
  FOR EACH ROW EXECUTE FUNCTION public.set_care_companion_updated_at();

CREATE TRIGGER home_services_updated_at
  BEFORE UPDATE ON public.home_services
  FOR EACH ROW EXECUTE FUNCTION public.set_care_companion_updated_at();

CREATE TRIGGER reference_photos_updated_at
  BEFORE UPDATE ON public.reference_photos
  FOR EACH ROW EXECUTE FUNCTION public.set_care_companion_updated_at();

-- Enforce the 10-photo-per-profile limit in the database, including concurrent
-- inserts. The per-profile transaction lock serializes photo creation.
CREATE FUNCTION public.enforce_reference_photos_limit()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
DECLARE
  existing_photo_count integer;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.user_id = OLD.user_id THEN
    RETURN NEW;
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    1650811044,
    pg_catalog.hashtext(NEW.user_id)
  );

  SELECT pg_catalog.count(*)
    INTO existing_photo_count
    FROM public.reference_photos AS photo
   WHERE photo.user_id = NEW.user_id
     AND photo.id <> NEW.id;

  IF existing_photo_count >= 10 THEN
    RAISE EXCEPTION 'A profile can have at most 10 reference photos.'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE TRIGGER reference_photos_limit
  BEFORE INSERT OR UPDATE OF user_id ON public.reference_photos
  FOR EACH ROW EXECUTE FUNCTION public.enforce_reference_photos_limit();

ALTER TABLE public.healthcare_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.home_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reference_photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY healthcare_contacts_caregiver_access
  ON public.healthcare_contacts
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = healthcare_contacts.user_id
         AND profile.caregiver_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = healthcare_contacts.user_id
         AND profile.caregiver_id = (SELECT auth.uid())
    )
  );

CREATE POLICY emergency_contacts_caregiver_access
  ON public.emergency_contacts
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = emergency_contacts.user_id
         AND profile.caregiver_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = emergency_contacts.user_id
         AND profile.caregiver_id = (SELECT auth.uid())
    )
  );

CREATE POLICY home_services_caregiver_access
  ON public.home_services
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = home_services.user_id
         AND profile.caregiver_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = home_services.user_id
         AND profile.caregiver_id = (SELECT auth.uid())
    )
  );

CREATE POLICY reference_photos_caregiver_access
  ON public.reference_photos
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = reference_photos.user_id
         AND profile.caregiver_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = reference_photos.user_id
         AND profile.caregiver_id = (SELECT auth.uid())
    )
  );

-- Explicit grants make the new tables available only to authenticated
-- caregivers at the SQL privilege layer; RLS then limits rows by ownership.
REVOKE ALL PRIVILEGES ON TABLE
  public.healthcare_contacts,
  public.emergency_contacts,
  public.home_services,
  public.reference_photos
FROM anon, PUBLIC;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.healthcare_contacts,
  public.emergency_contacts,
  public.home_services,
  public.reference_photos
TO authenticated;

-- Keep the object bucket private. If this bucket name already exists as public,
-- fail safely instead of silently leaving reference photos publicly readable.
DO $bucket$
BEGIN
  IF EXISTS (
    SELECT 1 FROM storage.buckets
     WHERE id = 'care-companion-reference-photos'
       AND public = true
  ) THEN
    RAISE EXCEPTION 'Bucket care-companion-reference-photos already exists and is public.';
  END IF;

  INSERT INTO storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
  )
  VALUES (
    'care-companion-reference-photos',
    'care-companion-reference-photos',
    false,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]
  )
  ON CONFLICT (id) DO UPDATE
    SET file_size_limit = EXCLUDED.file_size_limit,
        allowed_mime_types = EXCLUDED.allowed_mime_types;
END;
$bucket$;

-- Restrictive guards keep other existing permissive storage policies from
-- widening access to this bucket. Object paths use <profile-id>/<file-name>.
CREATE POLICY care_companion_reference_photos_authenticated_guard
  ON storage.objects
  AS RESTRICTIVE
  FOR ALL TO authenticated
  USING (
    bucket_id <> 'care-companion-reference-photos'
    OR (
      name ~ '^[^/]+/[^/]+$'
      AND EXISTS (
        SELECT 1 FROM public.profiles AS profile
         WHERE profile.id = split_part(name, '/', 1)
           AND profile.caregiver_id = (SELECT auth.uid())
      )
    )
  )
  WITH CHECK (
    bucket_id <> 'care-companion-reference-photos'
    OR (
      name ~ '^[^/]+/[^/]+$'
      AND EXISTS (
        SELECT 1 FROM public.profiles AS profile
         WHERE profile.id = split_part(name, '/', 1)
           AND profile.caregiver_id = (SELECT auth.uid())
      )
    )
  );

CREATE POLICY care_companion_reference_photos_insert_guard
  ON storage.objects
  AS RESTRICTIVE
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id <> 'care-companion-reference-photos'
    OR (
      name ~ '^[^/]+/[^/]+$'
      AND
      EXISTS (
        SELECT 1 FROM public.profiles AS profile
         WHERE profile.id = split_part(name, '/', 1)
           AND profile.caregiver_id = (SELECT auth.uid())
      )
      AND EXISTS (
        SELECT 1 FROM public.reference_photos AS photo
         WHERE photo.user_id = split_part(name, '/', 1)
           AND photo.storage_path = name
      )
    )
  );

CREATE POLICY care_companion_reference_photos_anon_guard
  ON storage.objects
  AS RESTRICTIVE
  FOR ALL TO anon
  USING (bucket_id <> 'care-companion-reference-photos')
  WITH CHECK (bucket_id <> 'care-companion-reference-photos');

CREATE POLICY care_companion_reference_photos_select
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'care-companion-reference-photos'
    AND name ~ '^[^/]+/[^/]+$'
    AND EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = split_part(name, '/', 1)
         AND profile.caregiver_id = (SELECT auth.uid())
    )
  );

CREATE POLICY care_companion_reference_photos_insert
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'care-companion-reference-photos'
    AND name ~ '^[^/]+/[^/]+$'
    AND EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = split_part(name, '/', 1)
         AND profile.caregiver_id = (SELECT auth.uid())
    )
    AND EXISTS (
      SELECT 1 FROM public.reference_photos AS photo
       WHERE photo.user_id = split_part(name, '/', 1)
         AND photo.storage_path = name
    )
  );

CREATE POLICY care_companion_reference_photos_update
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'care-companion-reference-photos'
    AND name ~ '^[^/]+/[^/]+$'
    AND EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = split_part(name, '/', 1)
         AND profile.caregiver_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    bucket_id = 'care-companion-reference-photos'
    AND name ~ '^[^/]+/[^/]+$'
    AND EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = split_part(name, '/', 1)
         AND profile.caregiver_id = (SELECT auth.uid())
    )
  );

CREATE POLICY care_companion_reference_photos_delete
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'care-companion-reference-photos'
    AND name ~ '^[^/]+/[^/]+$'
    AND EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = split_part(name, '/', 1)
         AND profile.caregiver_id = (SELECT auth.uid())
    )
  );

COMMIT;
