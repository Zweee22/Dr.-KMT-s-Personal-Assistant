BEGIN;

-- Anonymous Auth sessions also use authenticated. Require the signed JWT
-- claim to explicitly identify a permanent account for caregiver access.
ALTER POLICY profiles_caregiver_access ON public.profiles
  USING (
    caregiver_id = (SELECT auth.uid())
    AND ((SELECT auth.jwt()) ->> 'is_anonymous')::boolean IS FALSE
  )
  WITH CHECK (
    caregiver_id = (SELECT auth.uid())
    AND ((SELECT auth.jwt()) ->> 'is_anonymous')::boolean IS FALSE
  );

COMMIT;
