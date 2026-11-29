-- Disable new AI requests while retaining drafts and their provenance.
BEGIN;
REVOKE EXECUTE ON FUNCTION public.admit_explore_authoring(uuid,uuid,text,text,integer,integer),
 public.finish_explore_authoring(uuid,uuid,text,jsonb) FROM service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
