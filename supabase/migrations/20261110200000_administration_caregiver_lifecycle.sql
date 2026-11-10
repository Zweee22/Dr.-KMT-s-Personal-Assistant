BEGIN;
-- PREPARED ONLY: owner approval required. No Auth/Storage/dashboard settings changed.
DO $$ BEGIN
 IF current_user <> 'postgres' THEN RAISE EXCEPTION 'Use the trusted migration owner'; END IF;
END $$;
-- Serialize against concurrent registration while checking the existing-account policy.
LOCK TABLE auth.users IN SHARE ROW EXCLUSIVE MODE;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.explore_admins)<>2 OR
 (SELECT count(*) FROM auth.users u JOIN public.explore_admins a ON a.auth_user_id=u.id
  JOIN private.approved_caregivers p ON p.auth_user_id=u.id AND p.enabled
  WHERE u.id IN ('5d324683-522f-46ee-904e-47348d41e7ac','45b994d7-aed7-4f03-97c8-f7a6f51ae9d9')
    AND u.is_anonymous IS FALSE AND u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL)<>2
 THEN RAISE EXCEPTION 'Both verified administrators must already be approved'; END IF;
 IF EXISTS(SELECT 1 FROM auth.users WHERE is_anonymous IS FALSE AND deleted_at IS NULL
 AND id NOT IN ('5d324683-522f-46ee-904e-47348d41e7ac','45b994d7-aed7-4f03-97c8-f7a6f51ae9d9'))
 THEN RAISE EXCEPTION 'Other existing caregivers require an explicitly approved migration policy'; END IF;
END $$;
CREATE TABLE private.caregiver_accounts (
 auth_user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 display_name text NOT NULL DEFAULT 'Caregiver' CHECK(char_length(trim(display_name)) BETWEEN 1 AND 100 AND display_name !~ '[[:cntrl:]]'),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','suspended')),
 protected_administrator boolean NOT NULL DEFAULT false,
 revision bigint NOT NULL DEFAULT 1 CHECK(revision>0),
 updated_at timestamptz NOT NULL DEFAULT now(),
 updated_by uuid,
 reset_requested_at timestamptz,
 CHECK(NOT protected_administrator OR status='approved')
);
ALTER TABLE private.caregiver_accounts OWNER TO postgres;
ALTER TABLE private.caregiver_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.caregiver_accounts FROM PUBLIC,anon,authenticated,service_role,supabase_auth_admin;
-- Seed ONLY the two already approved administrators. Do not alter legacy registry/mappings.
INSERT INTO private.caregiver_accounts(auth_user_id,display_name,status,protected_administrator)
SELECT id,left(coalesce(nullif(trim(regexp_replace(raw_user_meta_data->>'display_name','[[:cntrl:]]','','g')),''),'Caregiver'),100),'approved',true
FROM auth.users WHERE id IN ('5d324683-522f-46ee-904e-47348d41e7ac','45b994d7-aed7-4f03-97c8-f7a6f51ae9d9');
CREATE FUNCTION public.protect_administration_accounts() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF OLD.protected_administrator AND (TG_OP='DELETE' OR NEW.status IS DISTINCT FROM 'approved' OR NEW.protected_administrator IS DISTINCT FROM true)
 THEN RAISE EXCEPTION 'Protected administrator'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.protect_administration_accounts() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER protect_administration_accounts BEFORE UPDATE OR DELETE ON private.caregiver_accounts
 FOR EACH ROW EXECUTE FUNCTION public.protect_administration_accounts();
CREATE FUNCTION public.register_pending_caregiver() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.is_anonymous IS FALSE THEN
  INSERT INTO private.caregiver_accounts(auth_user_id,display_name)
  VALUES(NEW.id,left(coalesce(nullif(trim(regexp_replace(NEW.raw_user_meta_data->>'display_name','[[:cntrl:]]','','g')),''),'Caregiver'),100))
  ON CONFLICT(auth_user_id) DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.register_pending_caregiver() FROM PUBLIC,anon,authenticated,service_role,supabase_auth_admin;
CREATE TRIGGER register_pending_caregiver AFTER INSERT OR UPDATE OF is_anonymous ON auth.users
 FOR EACH ROW EXECUTE FUNCTION public.register_pending_caregiver();
CREATE OR REPLACE FUNCTION public.is_approved_caregiver() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM private.caregiver_accounts a JOIN auth.users u ON u.id=a.auth_user_id
 WHERE a.auth_user_id=auth.uid() AND a.status='approved' AND u.is_anonymous IS FALSE
 AND u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL);
$$;
CREATE OR REPLACE FUNCTION public.is_explore_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT public.is_approved_caregiver() AND auth.uid() IN ('5d324683-522f-46ee-904e-47348d41e7ac'::uuid,'45b994d7-aed7-4f03-97c8-f7a6f51ae9d9'::uuid)
 AND EXISTS(SELECT 1 FROM public.explore_admins a WHERE a.auth_user_id=auth.uid());
$$;
-- If the existing Before User Created hook is configured, it now permits
-- registration, NOT access. The AFTER trigger assigns Pending in the same transaction.
-- Genuine anonymous parent creation remains independent of caregiver approval.
CREATE OR REPLACE FUNCTION public.before_user_created_caregiver_approval(event jsonb) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF jsonb_typeof(event->'user'->'is_anonymous') IS DISTINCT FROM 'boolean' THEN
  RETURN '{"error":{"http_code":403,"message":"Invalid registration."}}'::jsonb;
 END IF;
 IF event->'user'->'is_anonymous'='true'::jsonb THEN RETURN '{}'::jsonb; END IF;
 IF jsonb_typeof(event->'user'->'email')='string' AND char_length(trim(event->'user'->>'email')) BETWEEN 3 AND 254 THEN RETURN '{}'::jsonb; END IF;
 RETURN '{"error":{"http_code":403,"message":"A valid email is required."}}'::jsonb;
END $$;
REVOKE ALL ON FUNCTION public.is_approved_caregiver(),public.is_explore_admin() FROM PUBLIC,anon,authenticated,service_role,supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.is_approved_caregiver(),public.is_explore_admin() TO authenticated;
REVOKE ALL ON FUNCTION public.before_user_created_caregiver_approval(jsonb) FROM PUBLIC,anon,authenticated,service_role,supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.before_user_created_caregiver_approval(jsonb) TO supabase_auth_admin;
CREATE FUNCTION public.caregiver_account_status() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT a.status FROM private.caregiver_accounts a JOIN auth.users u ON u.id=a.auth_user_id
 WHERE u.id=auth.uid() AND u.is_anonymous IS FALSE AND u.deleted_at IS NULL;
$$;
REVOKE ALL ON FUNCTION public.caregiver_account_status() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.caregiver_account_status() TO authenticated;
CREATE FUNCTION public.admin_list_caregivers(p_page integer DEFAULT 0,p_status text DEFAULT 'all')
RETURNS TABLE(id uuid,display_name text,email text,registered_at timestamptz,status text,revision bigint,is_administrator boolean,email_confirmed boolean,profile_count integer,household_count integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.is_explore_admin() THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501'; END IF;
 IF p_page IS NULL OR p_page NOT BETWEEN 0 AND 999999 OR p_status IS NULL OR p_status NOT IN ('all','pending','approved','rejected','suspended') THEN RAISE EXCEPTION 'Invalid page/filter' USING ERRCODE='22023'; END IF;
 RETURN QUERY SELECT u.id,a.display_name,u.email::text,u.created_at,a.status,a.revision,a.protected_administrator,u.email_confirmed_at IS NOT NULL,
 (SELECT count(*)::integer FROM public.profiles p WHERE p.caregiver_id=u.id),
 (SELECT count(DISTINCT p.family_id)::integer FROM public.profiles p WHERE p.caregiver_id=u.id)
 FROM private.caregiver_accounts a JOIN auth.users u ON u.id=a.auth_user_id
 WHERE u.is_anonymous IS FALSE AND u.deleted_at IS NULL AND (p_status='all' OR a.status=p_status)
 ORDER BY u.created_at DESC,u.id LIMIT 21 OFFSET p_page*20;
END $$;
CREATE FUNCTION public.admin_manage_caregiver(p_user_id uuid,p_action text,p_revision bigint,p_name text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a private.caregiver_accounts; next_status text; address text;
BEGIN
 IF NOT public.is_explore_admin() THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501'; END IF;
 SELECT * INTO a FROM private.caregiver_accounts WHERE auth_user_id=p_user_id FOR UPDATE;
 IF NOT FOUND OR p_revision IS NULL OR a.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Account changed' USING ERRCODE='40001'; END IF;
 IF p_action='rename' THEN
  IF p_name IS NULL OR char_length(trim(p_name)) NOT BETWEEN 1 AND 100 OR p_name ~ '[[:cntrl:]]' THEN RAISE EXCEPTION 'Invalid name' USING ERRCODE='22023'; END IF;
  UPDATE private.caregiver_accounts SET display_name=trim(p_name),revision=revision+1,updated_at=now(),updated_by=auth.uid() WHERE auth_user_id=p_user_id; RETURN true;
 END IF;
 IF a.protected_administrator THEN RAISE EXCEPTION 'Protected administrator' USING ERRCODE='42501'; END IF;
 next_status:=CASE WHEN p_action='approve' AND a.status IN ('pending','rejected') THEN 'approved'
 WHEN p_action='reject' AND a.status='pending' THEN 'rejected'
 WHEN p_action='suspend' AND a.status='approved' THEN 'suspended'
 WHEN p_action='reactivate' AND a.status='suspended' THEN 'approved' ELSE NULL END;
 IF next_status IS NULL THEN RAISE EXCEPTION 'Invalid transition' USING ERRCODE='22023'; END IF;
 -- Keep existing service-only allowance/medication authorization in sync.
 -- Their shared locks serialize with revocation; do not replace those APIs.
 IF next_status='approved' THEN
  UPDATE private.approved_caregivers SET enabled=true WHERE auth_user_id=p_user_id;
  IF NOT FOUND THEN
   SELECT lower(trim(email)) INTO address FROM auth.users WHERE id=p_user_id AND is_anonymous IS FALSE AND deleted_at IS NULL;
   IF address IS NULL THEN RAISE EXCEPTION 'Account unavailable' USING ERRCODE='22023'; END IF;
   INSERT INTO private.approved_caregivers(email,auth_user_id,enabled) VALUES(address,p_user_id,true)
   ON CONFLICT(email) DO UPDATE SET auth_user_id=EXCLUDED.auth_user_id,enabled=true
   WHERE private.approved_caregivers.auth_user_id IS NULL OR private.approved_caregivers.auth_user_id=EXCLUDED.auth_user_id;
   IF NOT FOUND THEN RAISE EXCEPTION 'Approval identity conflict' USING ERRCODE='22023'; END IF;
  END IF;
 ELSE
  UPDATE private.approved_caregivers SET enabled=false WHERE auth_user_id=p_user_id;
 END IF;
 UPDATE private.caregiver_accounts SET status=next_status,revision=revision+1,updated_at=now(),updated_by=auth.uid() WHERE auth_user_id=p_user_id;
 RETURN true;
END $$;
CREATE FUNCTION public.admin_request_caregiver_reset(p_user_id uuid,p_revision bigint) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a private.caregiver_accounts; address text;
BEGIN
 IF NOT public.is_explore_admin() THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501'; END IF;
 SELECT * INTO a FROM private.caregiver_accounts WHERE auth_user_id=p_user_id FOR UPDATE;
 IF NOT FOUND OR p_revision IS NULL OR a.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Account changed' USING ERRCODE='40001'; END IF;
 IF a.reset_requested_at IS NOT NULL AND a.reset_requested_at>now()-interval '60 seconds' THEN RAISE EXCEPTION 'Wait before another reset' USING ERRCODE='40001'; END IF;
 SELECT email INTO address FROM auth.users WHERE id=p_user_id AND is_anonymous IS FALSE AND deleted_at IS NULL;
 IF address IS NULL THEN RAISE EXCEPTION 'Account unavailable' USING ERRCODE='22023'; END IF;
 UPDATE private.caregiver_accounts SET reset_requested_at=now(),revision=revision+1,updated_at=now(),updated_by=auth.uid() WHERE auth_user_id=p_user_id;
 RETURN address;
END $$;
REVOKE ALL ON FUNCTION public.admin_list_caregivers(integer,text),public.admin_manage_caregiver(uuid,text,bigint,text),public.admin_request_caregiver_reset(uuid,bigint)
 FROM PUBLIC,anon,authenticated,service_role,supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.admin_list_caregivers(integer,text),public.admin_manage_caregiver(uuid,text,bigint,text),public.admin_request_caregiver_reset(uuid,bigint) TO authenticated;
-- Add restrictive gates rather than altering permissive ownership/parent policies.
-- No existing profile, household, health, conversation or lesson rows are changed.
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['profiles','health_info','messages','memories','healthcare_contacts','emergency_contacts','home_services','reference_photos','medication_schedules','medication_schedule_versions','medication_occurrences','medication_acknowledgment_events','medication_time_resolution_events','explore_lesson_editions'] LOOP
  EXECUTE format('CREATE POLICY administration_caregiver_status_guard ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (((SELECT auth.jwt())->>''is_anonymous'')::boolean IS TRUE OR (SELECT public.is_approved_caregiver())) WITH CHECK (((SELECT auth.jwt())->>''is_anonymous'')::boolean IS TRUE OR (SELECT public.is_approved_caregiver()))',t);
 END LOOP;
END $$;
CREATE POLICY administration_caregiver_status_guard ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated
 USING (bucket_id NOT IN ('care-companion-reference-photos','explore-lesson-media') OR ((SELECT auth.jwt())->>'is_anonymous')::boolean IS TRUE OR (SELECT public.is_approved_caregiver()))
 WITH CHECK (bucket_id NOT IN ('care-companion-reference-photos','explore-lesson-media') OR ((SELECT auth.jwt())->>'is_anonymous')::boolean IS TRUE OR (SELECT public.is_approved_caregiver()));
COMMIT;
