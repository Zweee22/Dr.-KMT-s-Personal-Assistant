BEGIN;

-- Foundation only: no hook activation, account seeding, or changes to existing
-- application/Storage policies. Run as the trusted migration administrator.
-- Fail on a pre-existing schema instead of changing unrelated schema ACLs.
CREATE SCHEMA private AUTHORIZATION postgres;
REVOKE ALL PRIVILEGES ON SCHEMA private
  FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin;

CREATE TABLE private.approved_caregivers (
  email text PRIMARY KEY,
  auth_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  enabled boolean NOT NULL DEFAULT true,
  CONSTRAINT approved_caregivers_normalized_email CHECK (
    email = pg_catalog.lower(pg_catalog.btrim(email))
    AND pg_catalog.octet_length(email) BETWEEN 3 AND 254
    AND email COLLATE pg_catalog."C" ~ '^[^[:space:]@]+@[^[:space:]@]+$'
  )
);
ALTER TABLE private.approved_caregivers OWNER TO postgres;
ALTER TABLE private.approved_caregivers ENABLE ROW LEVEL SECURITY;
-- No browser policies. Only the owner administers this registry in SQL Editor.
REVOKE ALL PRIVILEGES ON TABLE private.approved_caregivers
  FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin;

CREATE FUNCTION public.is_approved_caregiver()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM private.approved_caregivers AS approval
    JOIN auth.users AS identity ON identity.id = approval.auth_user_id
    WHERE approval.auth_user_id = (SELECT auth.uid())
      AND approval.enabled
      AND identity.is_anonymous IS FALSE
      AND identity.email_confirmed_at IS NOT NULL
      AND identity.email IS NOT NULL
      AND pg_catalog.btrim(identity.email) <> ''
      AND identity.deleted_at IS NULL
  );
$function$;
ALTER FUNCTION public.is_approved_caregiver() OWNER TO postgres;
REVOKE ALL PRIVILEGES ON FUNCTION public.is_approved_caregiver()
  FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.is_approved_caregiver() TO authenticated;

CREATE FUNCTION public.before_user_created_caregiver_approval(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  denial CONSTANT jsonb := '{"error":{"http_code":403,"message":"Registration is restricted to approved study participants."}}'::jsonb;
  registration_email text;
BEGIN
  -- Only Supabase Auth can invoke this function. Inspect the Auth-supplied
  -- top-level user field, never client-controlled user_metadata.
  IF pg_catalog.jsonb_typeof(event) IS DISTINCT FROM 'object'
     OR pg_catalog.jsonb_typeof(event -> 'user') IS DISTINCT FROM 'object'
     OR pg_catalog.jsonb_typeof(event -> 'user' -> 'is_anonymous') IS DISTINCT FROM 'boolean' THEN
    RETURN denial;
  END IF;

  -- Older adults never need registration, email, password, or approval.
  -- Return before querying the registry for genuine anonymous creation.
  IF event -> 'user' -> 'is_anonymous' = 'true'::jsonb THEN
    RETURN '{}'::jsonb;
  END IF;

  IF pg_catalog.jsonb_typeof(event -> 'user' -> 'email') IS DISTINCT FROM 'string' THEN
    RETURN denial;
  END IF;
  registration_email := pg_catalog.lower(pg_catalog.btrim(event -> 'user' ->> 'email'));
  IF EXISTS (
    SELECT 1 FROM private.approved_caregivers AS approval
    WHERE approval.email = registration_email AND approval.enabled
  ) THEN
    RETURN '{}'::jsonb;
  END IF;
  RETURN denial;
  -- Unexpected database errors propagate: registration fails closed.
END;
$function$;
ALTER FUNCTION public.before_user_created_caregiver_approval(jsonb) OWNER TO postgres;
REVOKE ALL PRIVILEGES ON FUNCTION public.before_user_created_caregiver_approval(jsonb)
  FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin;
GRANT USAGE ON SCHEMA public TO supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.before_user_created_caregiver_approval(jsonb)
  TO supabase_auth_admin;

-- Definer functions deliberately avoid granting Auth/browser roles direct
-- registry access. They contain static SQL only and return no registry values.
COMMENT ON TABLE private.approved_caregivers IS
  'Administrator-managed study approval: email allows registration; manually bound Auth UUID allows caregiver access. No automatic binding or participant seed data.';
COMMENT ON FUNCTION public.is_approved_caregiver() IS
  'Current identity eligibility only; not yet installed in application authorization or RLS. Anonymous conversion alone cannot establish approval.';
COMMENT ON FUNCTION public.before_user_created_caregiver_approval(jsonb) IS
  'Inactive until explicitly configured as the Supabase Before User Created hook. Allows genuine anonymous creation independently of caregiver approval.';

COMMIT;

-- Read-only verification (no participant/Auth records):
-- SELECT nspname, pg_catalog.pg_get_userbyid(nspowner) AS owner, nspacl
-- FROM pg_catalog.pg_namespace WHERE nspname = 'private';
-- SELECT relrowsecurity, relacl FROM pg_catalog.pg_class
-- WHERE oid = 'private.approved_caregivers'::regclass;
-- SELECT r.rolname,
--   pg_catalog.has_schema_privilege(r.oid, 'private', 'USAGE') AS private_usage,
--   pg_catalog.has_table_privilege(r.oid, 'private.approved_caregivers', 'SELECT') AS registry_select,
--   pg_catalog.has_table_privilege(r.oid, 'private.approved_caregivers', 'INSERT') AS registry_insert,
--   pg_catalog.has_table_privilege(r.oid, 'private.approved_caregivers', 'UPDATE') AS registry_update,
--   pg_catalog.has_table_privilege(r.oid, 'private.approved_caregivers', 'DELETE') AS registry_delete,
--   pg_catalog.has_function_privilege(r.oid, 'public.is_approved_caregiver()', 'EXECUTE') AS helper_execute,
--   pg_catalog.has_function_privilege(r.oid, 'public.before_user_created_caregiver_approval(jsonb)', 'EXECUTE') AS hook_execute
-- FROM pg_catalog.pg_roles r
-- WHERE r.rolname IN ('anon','authenticated','service_role','supabase_auth_admin');
-- Expected: all private/table access false; helper only authenticated;
-- hook only supabase_auth_admin among these roles. Investigate inherited grants.
-- SELECT proname, prosecdef, proconfig, proacl
-- FROM pg_catalog.pg_proc WHERE oid IN (
--   'public.is_approved_caregiver()'::regprocedure,
--   'public.before_user_created_caregiver_approval(jsonb)'::regprocedure);
-- Expected: both SECURITY DEFINER, empty search_path, no PUBLIC execution.
-- Also verify private is NOT an exposed API schema and the hook stays disabled.

-- Rollback strategy: before application/RLS adoption, use a NEW reviewed forward
-- migration. Disable any configured hook FIRST. Preserve approval data if any
-- has since been entered; do not drop the registry simply to disable enrollment.
-- Drop both functions with RESTRICT only after confirming no dependents.
-- Drop the table with RESTRICT only if empty or deletion is explicitly approved.
-- Drop the private schema with RESTRICT only if empty and created by this phase.
-- Never use CASCADE. Do not revoke public schema USAGE from supabase_auth_admin:
-- it may be shared with other Auth functions. Existing authorization is unchanged
-- by this foundation, so leaving unused objects in place is the safest rollback.
