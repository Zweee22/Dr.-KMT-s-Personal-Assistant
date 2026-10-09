BEGIN;

-- Apply only after existing caregivers are approved/bound and the deployed

-- application dashboard checkpoint passes. Preserve all Companion policies.

ALTER POLICY profiles_caregiver_access ON public.profiles
USING (
    caregiver_id = (SELECT auth.uid())
    AND (SELECT public.is_approved_caregiver())
    AND ((SELECT auth.jwt()) ->> 'is_anonymous')::boolean IS FALSE
  )
  WITH CHECK (
    caregiver_id = (SELECT auth.uid())
    AND (SELECT public.is_approved_caregiver())
    AND ((SELECT auth.jwt()) ->> 'is_anonymous')::boolean IS FALSE
  );

ALTER POLICY health_info_caregiver_access ON public.health_info
USING (
    EXISTS (
      SELECT 1
      FROM public.profiles AS p
      WHERE p.id = health_info.user_id
        AND (p.caregiver_id = (SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles AS p
      WHERE p.id = health_info.user_id
        AND (p.caregiver_id = (SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()))
    )
  );

ALTER POLICY messages_caregiver_access ON public.messages
USING (
    EXISTS (
      SELECT 1
      FROM public.profiles AS p
      WHERE p.id = messages.user_id
        AND (p.caregiver_id = (SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles AS p
      WHERE p.id = messages.user_id
        AND (p.caregiver_id = (SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()))
    )
  );

ALTER POLICY memories_caregiver_access ON public.memories
USING (
    EXISTS (
      SELECT 1
      FROM public.profiles AS p
      WHERE p.id = memories.user_id
        AND (p.caregiver_id = (SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles AS p
      WHERE p.id = memories.user_id
        AND (p.caregiver_id = (SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()))
    )
  );

ALTER POLICY healthcare_contacts_caregiver_access ON public.healthcare_contacts
USING (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = healthcare_contacts.user_id
         AND (profile.caregiver_id = (SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = healthcare_contacts.user_id
         AND (profile.caregiver_id = (SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()))
    )
  );

ALTER POLICY emergency_contacts_caregiver_access ON public.emergency_contacts
USING (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = emergency_contacts.user_id
         AND (profile.caregiver_id = (SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = emergency_contacts.user_id
         AND (profile.caregiver_id = (SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()))
    )
  );

ALTER POLICY home_services_caregiver_access ON public.home_services
USING (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = home_services.user_id
         AND (profile.caregiver_id = (SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = home_services.user_id
         AND (profile.caregiver_id = (SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()))
    )
  );

ALTER POLICY reference_photos_caregiver_access ON public.reference_photos
USING (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = reference_photos.user_id
         AND (profile.caregiver_id = (SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = reference_photos.user_id
         AND (profile.caregiver_id = (SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()))
    )
  );

ALTER POLICY care_companion_reference_photos_select ON storage.objects
USING (
    bucket_id = 'care-companion-reference-photos'
    AND storage.objects.name ~ '^[^/]+/[^/]+$'
    AND EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = split_part(storage.objects.name, '/', 1)
         AND (profile.caregiver_id = (SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()))
    )
  );

ALTER POLICY care_companion_reference_photos_insert ON storage.objects
WITH CHECK (
    bucket_id = 'care-companion-reference-photos'
    AND storage.objects.name ~ '^[^/]+/[^/]+$'
    AND EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = split_part(storage.objects.name, '/', 1)
         AND (profile.caregiver_id = (SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()))
    )
    AND EXISTS (
      SELECT 1 FROM public.reference_photos AS photo
       WHERE photo.user_id = split_part(storage.objects.name, '/', 1)
         AND photo.storage_path = storage.objects.name
    )
  );

ALTER POLICY care_companion_reference_photos_delete ON storage.objects
USING (
    bucket_id = 'care-companion-reference-photos'
    AND storage.objects.name ~ '^[^/]+/[^/]+$'
    AND EXISTS (
      SELECT 1 FROM public.profiles AS profile
       WHERE profile.id = split_part(storage.objects.name, '/', 1)
         AND (profile.caregiver_id = (SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()))
    )
  );

ALTER POLICY care_companion_reference_photos_authenticated_guard ON storage.objects
USING (
    bucket_id <> 'care-companion-reference-photos'
    OR (
      storage.objects.name ~ '^[^/]+/[^/]+$'
      AND EXISTS (
        SELECT 1 FROM public.profiles AS profile
         WHERE profile.id = split_part(storage.objects.name, '/', 1)
           AND (
             (profile.caregiver_id = (SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()))
             OR profile.end_user_auth_id = (SELECT auth.uid())
           )
      )
    )
  );

ALTER POLICY care_companion_reference_photos_insert_guard ON storage.objects
WITH CHECK (
    bucket_id <> 'care-companion-reference-photos'
    OR (
      storage.objects.name ~ '^[^/]+/[^/]+$'
      AND EXISTS (
        SELECT 1 FROM public.profiles AS profile
         WHERE profile.id = split_part(storage.objects.name, '/', 1)
           AND (profile.caregiver_id = (SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()))
      )
      AND EXISTS (
        SELECT 1 FROM public.reference_photos AS photo
         WHERE photo.user_id = split_part(storage.objects.name, '/', 1)
           AND photo.storage_path = storage.objects.name
      )
    )
  );

ALTER POLICY care_companion_reference_photos_delete_guard ON storage.objects
USING (
    bucket_id <> 'care-companion-reference-photos'
    OR (
      storage.objects.name ~ '^[^/]+/[^/]+$'
      AND EXISTS (
        SELECT 1 FROM public.profiles AS profile
         WHERE profile.id = split_part(storage.objects.name, '/', 1)
           AND (profile.caregiver_id = (SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()))
      )
    )
  );

-- Reference Photo UPDATE remains prohibited by 20261009140000.

COMMIT;
