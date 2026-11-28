-- Disable the Phase 3 read and approval paths while retaining the stored approval records.
-- Coordinate with returning the app to its previous release or restoring deployment protection.
BEGIN;
REVOKE SELECT (lesson_id, language, version, withdrawn_at)
  ON public.explore_public_editions FROM service_role;
REVOKE EXECUTE ON FUNCTION public.set_explore_public_edition(text,text,integer,boolean,boolean)
  FROM authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
