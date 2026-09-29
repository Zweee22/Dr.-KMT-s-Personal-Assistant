BEGIN;

-- Replace the authenticated Storage policies whose unqualified `name`
-- references were shadowed by columns in their subqueries. The anonymous
-- restrictive guard and bucket settings are intentionally left unchanged.
DROP POLICY care_companion_reference_photos_authenticated_guard
  ON storage.objects;
DROP POLICY care_companion_reference_photos_insert_guard
  ON storage.objects;
DROP POLICY care_companion_reference_photos_select
  ON storage.objects;
DROP POLICY care_companion_reference_photos_insert
  ON storage.objects;
DROP POLICY care_companion_reference_photos_update
  ON storage.objects;
DROP POLICY care_companion_reference_photos_delete
  ON storage.objects;

CREATE POLICY care_companion_reference_photos_authenticated_guard
  ON storage.objects
  AS RESTRICTIVE
  FOR ALL TO authenticated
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

CREATE POLICY care_companion_reference_photos_insert_guard
  ON storage.objects
  AS RESTRICTIVE
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id <> 'care-companion-reference-photos'
    OR (
      storage.objects.name ~ '^[^/]+/[^/]+$'
      AND EXISTS (
        SELECT 1 FROM public.profiles AS profile
         WHERE profile.id = split_part(storage.objects.name, '/', 1)
           AND profile.caregiver_id = (SELECT auth.uid())
      )
      AND EXISTS (
        SELECT 1 FROM public.reference_photos AS photo
         WHERE photo.user_id = split_part(storage.objects.name, '/', 1)
           AND photo.storage_path = storage.objects.name
      )
    )
  );

CREATE POLICY care_companion_reference_photos_select
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'care-companion-reference-photos'
    AND storage.objects.name ~ '^[^/]+/[^/]+$'
    AND EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = split_part(storage.objects.name, '/', 1)
         AND profile.caregiver_id = (SELECT auth.uid())
    )
  );

CREATE POLICY care_companion_reference_photos_insert
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'care-companion-reference-photos'
    AND storage.objects.name ~ '^[^/]+/[^/]+$'
    AND EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = split_part(storage.objects.name, '/', 1)
         AND profile.caregiver_id = (SELECT auth.uid())
    )
    AND EXISTS (
      SELECT 1 FROM public.reference_photos AS photo
       WHERE photo.user_id = split_part(storage.objects.name, '/', 1)
         AND photo.storage_path = storage.objects.name
    )
  );

CREATE POLICY care_companion_reference_photos_update
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'care-companion-reference-photos'
    AND storage.objects.name ~ '^[^/]+/[^/]+$'
    AND EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = split_part(storage.objects.name, '/', 1)
         AND profile.caregiver_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    bucket_id = 'care-companion-reference-photos'
    AND storage.objects.name ~ '^[^/]+/[^/]+$'
    AND EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = split_part(storage.objects.name, '/', 1)
         AND profile.caregiver_id = (SELECT auth.uid())
    )
  );

CREATE POLICY care_companion_reference_photos_delete
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'care-companion-reference-photos'
    AND storage.objects.name ~ '^[^/]+/[^/]+$'
    AND EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = split_part(storage.objects.name, '/', 1)
         AND profile.caregiver_id = (SELECT auth.uid())
    )
  );

COMMIT;
