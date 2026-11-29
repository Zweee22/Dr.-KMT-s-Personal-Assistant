BEGIN;
DO $$ BEGIN
 IF current_user IN ('anon','authenticated','service_role','authenticator') THEN
  RAISE EXCEPTION 'Use the trusted migration owner';
 END IF;
END $$;

CREATE TABLE private.explore_authoring_requests (
 owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 request_id uuid NOT NULL,
 fingerprint text NOT NULL CHECK (fingerprint ~ '^[a-f0-9]{64}$'),
 kind text NOT NULL CHECK (kind IN ('generate','suggest')),
 started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 state text NOT NULL DEFAULT 'inflight' CHECK (state IN ('inflight','done','failed','clarify')),
 draft_id text,
 PRIMARY KEY (owner_id,request_id),
 CHECK (draft_id IS NULL OR (kind='generate' AND state='done'))
);
CREATE INDEX explore_authoring_started ON private.explore_authoring_requests(started_at);
CREATE INDEX explore_authoring_draft ON private.explore_authoring_requests(owner_id,draft_id) WHERE draft_id IS NOT NULL;
ALTER TABLE private.explore_authoring_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.explore_authoring_requests FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.admit_explore_authoring(p_owner uuid,p_request uuid,p_kind text,p_fingerprint text,p_owner_limit integer,p_global_limit integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE prior private.explore_authoring_requests; ts timestamptz; day_start timestamptz;
BEGIN
 PERFORM 1 FROM private.caregiver_accounts a JOIN auth.users u ON u.id=a.auth_user_id
 WHERE a.auth_user_id=p_owner AND a.status='approved' AND u.is_anonymous IS FALSE
   AND u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL FOR SHARE OF a,u;
 IF NOT FOUND THEN RETURN '{"state":"access"}'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(712860416,6);
 ts:=clock_timestamp();
 day_start:=date_trunc('day',ts,'UTC');
 -- Completed draft links are retained for provenance. Expired attempts retain
 -- request IDs so delayed replays cannot trigger further model charges.
 UPDATE private.explore_authoring_requests SET state='failed'
 WHERE owner_id=p_owner AND state='inflight' AND started_at<=ts-interval '150 seconds';
 SELECT * INTO prior FROM private.explore_authoring_requests WHERE owner_id=p_owner AND request_id=p_request;
 IF FOUND THEN
  IF prior.fingerprint<>p_fingerprint OR prior.kind<>p_kind THEN RETURN '{"state":"conflict"}'; END IF;
  RETURN jsonb_build_object('state',prior.state,'draftId',(
    SELECT id FROM public.explore_caregiver_drafts WHERE id=prior.draft_id AND owner_id=p_owner AND deleted_at IS NULL));
 END IF;
 IF EXISTS (SELECT 1 FROM private.explore_authoring_requests WHERE owner_id=p_owner AND state='inflight') THEN
  RETURN '{"state":"busy"}';
 END IF;
 IF p_owner_limit IS NULL OR p_global_limit IS NULL OR p_owner_limit NOT BETWEEN 1 AND 100 OR p_global_limit NOT BETWEEN 1 AND 10000
 OR (SELECT count(*) FROM private.explore_authoring_requests WHERE owner_id=p_owner AND started_at>=day_start)>=p_owner_limit
 OR (SELECT count(*) FROM private.explore_authoring_requests WHERE started_at>=day_start)>=p_global_limit THEN
  RETURN '{"state":"limit"}';
 END IF;
 INSERT INTO private.explore_authoring_requests(owner_id,request_id,fingerprint,kind,started_at)
 VALUES(p_owner,p_request,p_fingerprint,p_kind,ts);
 RETURN '{"state":"admitted"}';
END $$;

CREATE FUNCTION public.finish_explore_authoring(p_owner uuid,p_request uuid,p_state text,p_content jsonb DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE row_kind text; generated_id text;
BEGIN
 PERFORM 1 FROM private.caregiver_accounts a JOIN auth.users u ON u.id=a.auth_user_id
 WHERE a.auth_user_id=p_owner AND a.status='approved' AND u.is_anonymous IS FALSE
   AND u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL FOR SHARE OF a,u;
 IF NOT FOUND THEN RETURN false; END IF;
 SELECT kind INTO row_kind FROM private.explore_authoring_requests WHERE owner_id=p_owner AND request_id=p_request
   AND state='inflight' AND started_at>clock_timestamp()-interval '150 seconds' FOR UPDATE;
 IF NOT FOUND OR p_state IS NULL OR p_state NOT IN ('done','failed','clarify') THEN RETURN false; END IF;
 IF row_kind='generate' AND p_state='done' THEN
  generated_id:=p_content->>'id';
  IF generated_id IS NULL OR NOT public.explore_lesson_structure_valid(p_content,generated_id,p_content->>'language')
     THEN RETURN false; END IF;
  IF public.write_explore_caregiver_draft(p_owner,generated_id,0,p_content) IS DISTINCT FROM 1 THEN RETURN false; END IF;
 ELSIF p_content IS NOT NULL THEN RETURN false;
 END IF;
 UPDATE private.explore_authoring_requests SET state=p_state,draft_id=generated_id
 WHERE owner_id=p_owner AND request_id=p_request;
 RETURN true;
END $$;

CREATE FUNCTION public.explore_draft_started_with_ai(p_owner uuid,p_id text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS (SELECT 1 FROM private.explore_authoring_requests WHERE owner_id=p_owner AND draft_id=p_id AND state='done');
$$;
REVOKE ALL ON FUNCTION public.admit_explore_authoring(uuid,uuid,text,text,integer,integer),
 public.finish_explore_authoring(uuid,uuid,text,jsonb), public.explore_draft_started_with_ai(uuid,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admit_explore_authoring(uuid,uuid,text,text,integer,integer),
 public.finish_explore_authoring(uuid,uuid,text,jsonb), public.explore_draft_started_with_ai(uuid,text) TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
