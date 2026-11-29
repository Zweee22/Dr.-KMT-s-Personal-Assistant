-- Data-preserving disablement. Roll the application back to Phase 4 after this.
BEGIN;
REVOKE EXECUTE ON FUNCTION public.manage_explore_private_edition(uuid,text,text,uuid,integer,jsonb,text,uuid,jsonb) FROM service_role;
REVOKE EXECUTE ON FUNCTION public.list_explore_owned_courses(integer) FROM authenticated;
CREATE OR REPLACE FUNCTION public.private_explore_grant(p_profile text,p_grant text)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT NULL::uuid;
$$;
NOTIFY pgrst, 'reload schema';
COMMIT;
