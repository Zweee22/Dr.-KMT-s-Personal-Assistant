BEGIN;
DO $$ BEGIN
 IF current_user IN ('anon','authenticated','service_role','authenticator') THEN
  RAISE EXCEPTION 'Use the trusted migration owner';
 END IF;
END $$;

CREATE TABLE public.explore_private_editions (
 id uuid PRIMARY KEY,
 course_id text NOT NULL,
 owner_id uuid NOT NULL,
 version integer NOT NULL CHECK (version > 0),
 language text NOT NULL CHECK (language IN ('en','my')),
 draft_revision integer NOT NULL,
 content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object' AND octet_length(content::text) <= 262144),
 provenance jsonb NOT NULL DEFAULT '{}'::jsonb,
 state text NOT NULL DEFAULT 'staging' CHECK (state IN ('staging','active','archived','failed')),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(course_id,version)
);
CREATE FUNCTION public.protect_explore_private_edition() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Private editions are retained'; END IF;
 IF (to_jsonb(NEW)-'state') IS DISTINCT FROM (to_jsonb(OLD)-'state') THEN
  RAISE EXCEPTION 'Private edition content is immutable';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.protect_explore_private_edition() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER explore_private_edition_immutable BEFORE UPDATE OR DELETE ON public.explore_private_editions
 FOR EACH ROW EXECUTE FUNCTION public.protect_explore_private_edition();
ALTER TABLE public.explore_private_editions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.explore_private_editions FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.explore_private_editions TO service_role;
ALTER TABLE public.explore_recommendations
 ADD COLUMN private_edition_id uuid REFERENCES public.explore_private_editions(id),
 ALTER COLUMN lesson_id DROP NOT NULL,
 ALTER COLUMN language DROP NOT NULL,
 ALTER COLUMN version DROP NOT NULL,
 ADD CONSTRAINT explore_recommendation_one_edition CHECK (
  (private_edition_id IS NULL AND num_nonnulls(lesson_id,language,version)=3) OR
  (private_edition_id IS NOT NULL AND num_nonnulls(lesson_id,language,version)=0)
 ),
 ADD UNIQUE(profile_id,private_edition_id);

-- A draft may be restored from its own published edition. A separate namespace
-- prevents draft media cleanup from touching immutable edition objects.
ALTER TABLE public.explore_caregiver_drafts
 ADD COLUMN private_base_id uuid REFERENCES public.explore_private_editions(id);

CREATE OR REPLACE FUNCTION public.withdraw_explore_recommendation(p_profile_id text, p_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM 1 FROM public.profiles WHERE id = p_profile_id AND caregiver_id = auth.uid() FOR UPDATE;
  IF NOT FOUND OR NOT public.is_approved_caregiver() THEN RETURN false; END IF;
  DELETE FROM public.explore_recommendations WHERE profile_id = p_profile_id AND id = p_id AND private_edition_id IS NULL;
  RETURN FOUND;
END;
$$;

CREATE FUNCTION public.private_explore_grant(p_profile text,p_grant text)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT e.id
 FROM public.explore_recommendations r
 JOIN public.explore_private_editions e ON e.id=r.private_edition_id
 JOIN public.profiles p ON p.id=r.profile_id AND p.caregiver_id=e.owner_id
 JOIN private.caregiver_accounts a ON a.auth_user_id=e.owner_id AND a.status='approved'
 JOIN auth.users u ON u.id=a.auth_user_id AND u.is_anonymous IS FALSE AND u.deleted_at IS NULL AND u.email_confirmed_at IS NOT NULL
 WHERE r.id::text=p_grant AND r.profile_id=p_profile AND r.shared_by=e.owner_id
 AND e.state='active' AND e.content->>'reviewDue'>=to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD')
 AND e.language=CASE WHEN trim(p.language) ~* '^(my([-_]|$)|burmese|myanmar|မြန်မာ)' THEN 'my' ELSE 'en' END;
$$;

CREATE FUNCTION public.manage_explore_private_edition(
 p_owner uuid,p_action text,p_course text,p_edition uuid DEFAULT NULL,p_revision integer DEFAULT NULL,
 p_content jsonb DEFAULT NULL,p_profile text DEFAULT NULL,p_grant uuid DEFAULT NULL,p_provenance jsonb DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE e public.explore_private_editions; v integer; grant_id uuid; previous public.explore_recommendations; without_media jsonb;
BEGIN
 PERFORM 1 FROM private.caregiver_accounts a JOIN auth.users u ON u.id=a.auth_user_id
 WHERE a.auth_user_id=p_owner AND a.status='approved' AND u.is_anonymous IS FALSE
 AND u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL FOR SHARE OF a,u;
 IF NOT FOUND THEN RETURN NULL; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_course,0));
 IF p_action='sweep' THEN
  UPDATE public.explore_private_editions SET state='failed'
   WHERE course_id=p_course AND owner_id=p_owner AND state='staging' AND created_at<now()-interval '1 hour';
  RETURN NULL;
 END IF;
 IF p_action='stage' THEN
  PERFORM 1 FROM public.explore_caregiver_drafts WHERE id=p_course AND owner_id=p_owner
   AND revision=p_revision AND deleted_at IS NULL AND content->>'language'=p_content->>'language' FOR UPDATE;
  IF NOT FOUND OR EXISTS(SELECT 1 FROM public.explore_private_editions WHERE course_id=p_course AND (state='archived' OR owner_id<>p_owner)) THEN RETURN NULL; END IF;
  IF EXISTS(SELECT 1 FROM public.explore_private_editions WHERE course_id=p_course AND draft_revision=p_revision AND state IN ('staging','active')) THEN RETURN NULL; END IF;
  SELECT coalesce(max(version),0)+1 INTO v FROM public.explore_private_editions WHERE course_id=p_course;
  p_content:=jsonb_set(p_content,'{version}',to_jsonb(v));
  SELECT jsonb_set(p_content,'{guide,steps}',jsonb_agg(step-'media' ORDER BY n)) INTO without_media
   FROM jsonb_array_elements(p_content->'guide'->'steps') WITH ORDINALITY AS steps(step,n);
  IF NOT public.explore_lesson_structure_valid(without_media,p_course,p_content->>'language') THEN RETURN NULL; END IF;
  INSERT INTO public.explore_private_editions(id,course_id,owner_id,version,language,draft_revision,content,provenance)
   VALUES(p_edition,p_course,p_owner,v,p_content->>'language',p_revision,p_content,coalesce(p_provenance,'{}'));
  RETURN p_edition;
 END IF;
 SELECT * INTO e FROM public.explore_private_editions WHERE id=p_edition AND course_id=p_course AND owner_id=p_owner;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF p_action='fail' THEN
  UPDATE public.explore_private_editions SET state='failed' WHERE id=e.id AND state='staging';
  IF FOUND THEN RETURN e.id; END IF;
 ELSIF p_action='activate' AND e.state='staging' THEN
  PERFORM 1 FROM public.explore_caregiver_drafts WHERE id=p_course AND owner_id=p_owner
   AND revision=e.draft_revision AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND OR EXISTS(SELECT 1 FROM public.explore_private_editions WHERE course_id=p_course AND state='archived') THEN RETURN NULL; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(e.content->'guide'->'steps') step
    WHERE step ? 'media' AND NOT EXISTS (
      SELECT 1 FROM storage.objects o WHERE o.bucket_id='explore-private-edition-media'
      AND o.name=e.id::text || '/' || (step->'media'->>'key'))) THEN RETURN NULL; END IF;
  UPDATE public.explore_private_editions SET state='active' WHERE id=e.id;
  RETURN e.id;
 ELSIF p_action='archive' AND e.state='active' THEN
  UPDATE public.explore_private_editions SET state=CASE WHEN state='active' THEN 'archived' ELSE 'failed' END
   WHERE course_id=p_course AND owner_id=p_owner AND state IN ('active','staging');
  RETURN e.id;
 ELSIF p_action='revise' AND e.state='active' THEN
  UPDATE public.explore_caregiver_drafts SET content=content_from_edition.content, revision=revision+1,
    updated_at=now(),deleted_at=NULL,private_base_id=e.id
  FROM (SELECT e.content - 'version' AS content) content_from_edition
  WHERE public.explore_caregiver_drafts.id=p_course AND owner_id=p_owner AND deleted_at IS NOT NULL;
  RETURN e.id;
 ELSIF p_action IN ('share','withdraw') THEN
  PERFORM 1 FROM public.profiles WHERE id=p_profile AND caregiver_id=p_owner
    AND (p_action='withdraw' OR e.language=CASE WHEN trim(language) ~* '^(my([-_]|$)|burmese|myanmar|မြန်မာ)' THEN 'my' ELSE 'en' END) FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT r.* INTO previous FROM public.explore_recommendations r JOIN public.explore_private_editions old ON old.id=r.private_edition_id
   WHERE r.profile_id=p_profile AND r.shared_by=p_owner AND old.course_id=p_course AND old.owner_id=p_owner;
  IF previous.id IS DISTINCT FROM p_grant THEN RETURN NULL; END IF;
  IF p_action='withdraw' THEN
   DELETE FROM public.explore_recommendations WHERE id=previous.id;
   IF FOUND THEN RETURN previous.id; END IF;
  ELSIF e.state='active' AND e.content->>'reviewDue'>=to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD') THEN
   IF previous.private_edition_id=e.id THEN RETURN previous.id; END IF;
   DELETE FROM public.explore_recommendations WHERE id=previous.id;
   INSERT INTO public.explore_recommendations(profile_id,private_edition_id,shared_by)
    VALUES(p_profile,e.id,p_owner) RETURNING id INTO grant_id;
   RETURN grant_id;
  END IF;
 END IF;
 RETURN NULL;
END $$;

REVOKE ALL ON FUNCTION public.private_explore_grant(text,text), public.manage_explore_private_edition(uuid,text,text,uuid,integer,jsonb,text,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.private_explore_grant(text,text), public.manage_explore_private_edition(uuid,text,text,uuid,integer,jsonb,text,uuid,jsonb) TO service_role;

CREATE FUNCTION public.list_explore_owned_courses(p_offset integer DEFAULT 0)
RETURNS TABLE(id text, title text, updated_at timestamptz, state text, draft jsonb, has_shares boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH editions AS (
  SELECT DISTINCT ON (e.course_id) e.course_id,e.content,e.created_at,e.state
  FROM public.explore_private_editions e
  WHERE e.owner_id=auth.uid() AND e.state IN ('active','archived')
  ORDER BY e.course_id,e.version DESC
 )
 SELECT d.id,coalesce(e.content->'guide'->>'title',d.content->'guide'->>'title'),greatest(d.updated_at,e.created_at),
  coalesce(e.state,'draft'),CASE WHEN d.deleted_at IS NULL AND e.course_id IS NULL THEN d.content ELSE NULL END,
  EXISTS (SELECT 1 FROM public.explore_private_editions pe JOIN public.explore_recommendations r ON r.private_edition_id=pe.id
          JOIN public.profiles p ON p.id=r.profile_id AND p.caregiver_id=auth.uid()
          WHERE pe.course_id=d.id AND pe.owner_id=auth.uid()
          AND public.private_explore_grant(p.id,r.id::text)=pe.id)
 FROM public.explore_caregiver_drafts d LEFT JOIN editions e ON e.course_id=d.id
 WHERE d.owner_id=auth.uid() AND public.is_approved_caregiver() AND (d.deleted_at IS NULL OR e.course_id IS NOT NULL)
 ORDER BY greatest(d.updated_at,e.created_at) DESC,d.id
 OFFSET greatest(p_offset,0) LIMIT 25;
$$;
REVOKE ALL ON FUNCTION public.list_explore_owned_courses(integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.list_explore_owned_courses(integer) TO authenticated;

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 VALUES ('explore-private-edition-media','explore-private-edition-media',false,5242880,ARRAY['image/webp']);
CREATE POLICY private_edition_media_client_guard ON storage.objects AS RESTRICTIVE FOR ALL TO anon,authenticated
 USING (bucket_id <> 'explore-private-edition-media') WITH CHECK (bucket_id <> 'explore-private-edition-media');

-- Saved guides retain records while withdrawn private shares stop occupying slots.
CREATE FUNCTION public.explore_saved_grant_valid(p_profile text,p_guide jsonb)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT NOT ((p_guide->'curated') ? 'privateGrant')
  OR EXISTS (
   SELECT 1 FROM public.explore_private_editions e
   WHERE e.id=public.private_explore_grant(p_profile,p_guide->'curated'->>'privateGrant')
   AND e.course_id=p_guide->'curated'->>'id'
   AND e.version::text=p_guide->'curated'->>'version'
   AND e.language=p_guide->>'language'
 );
$$;
REVOKE ALL ON FUNCTION public.explore_saved_grant_valid(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.read_explore_guides(p_profile_id text, p_auth_user_id uuid, p_id uuid DEFAULT NULL)
RETURNS TABLE(id uuid, saved_at timestamptz, guide jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT s.id, s.saved_at, s.guide
  FROM public.explore_saved_guides s
  JOIN public.profiles p ON p.id = s.profile_id
  JOIN auth.users u ON u.id = p.end_user_auth_id AND u.is_anonymous IS TRUE AND u.deleted_at IS NULL
  WHERE p.id = p_profile_id AND u.id = p_auth_user_id
    AND (p_id IS NULL OR s.id = p_id)
    AND jsonb_typeof(s.guide->'curated') = 'object'
    AND public.explore_saved_grant_valid(p_profile_id,s.guide)
  ORDER BY s.saved_at DESC, s.id
  LIMIT 30;
$$;

CREATE OR REPLACE FUNCTION public.save_explore_guide(p_profile_id text, p_auth_user_id uuid, p_guide jsonb)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_id uuid;
BEGIN
  PERFORM 1 FROM public.profiles WHERE id = p_profile_id AND end_user_auth_id = p_auth_user_id FOR UPDATE;
  IF NOT FOUND THEN RETURN 'access'; END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_auth_user_id AND is_anonymous IS TRUE AND deleted_at IS NULL) THEN RETURN 'access'; END IF;
  IF p_guide IS NULL OR jsonb_typeof(p_guide) <> 'object' OR octet_length(p_guide::text) > 262144
    OR (p_guide->>'version') IS DISTINCT FROM '1' OR p_guide->'guide'->>'kind' IS DISTINCT FROM 'guide'
    OR COALESCE(p_guide->>'language', '') NOT IN ('en','my')
    OR jsonb_typeof(p_guide->'curated') IS DISTINCT FROM 'object'
    OR COALESCE(p_guide->'curated'->>'id', '') !~ '^[a-z][a-z0-9-]{0,79}$'
    OR COALESCE(p_guide->'curated'->>'version', '') !~ '^[1-9][0-9]*$'
    OR COALESCE(p_guide->'curated'->>'startingPoint', '') NOT IN ('beginning','app-open') THEN RAISE EXCEPTION 'Invalid guide'; END IF;
  IF NOT public.explore_saved_grant_valid(p_profile_id,p_guide) THEN RETURN 'access'; END IF;
  v_id := (p_guide->>'id')::uuid;
  IF EXISTS (SELECT 1 FROM public.explore_saved_guides WHERE id = v_id) THEN
    IF EXISTS (SELECT 1 FROM public.explore_saved_guides WHERE id = v_id AND profile_id = p_profile_id
      AND jsonb_typeof(guide->'curated') = 'object') THEN RETURN 'saved'; END IF;
    RETURN 'access';
  END IF;
  IF (SELECT count(*) FROM public.explore_saved_guides WHERE profile_id = p_profile_id
    AND jsonb_typeof(guide->'curated') = 'object' AND public.explore_saved_grant_valid(p_profile_id,guide)) >= 30 THEN RETURN 'limit'; END IF;
  INSERT INTO public.explore_saved_guides(id, profile_id, title, language, guide)
    VALUES (v_id, p_profile_id, p_guide->'guide'->>'title', p_guide->>'language', p_guide)
    ON CONFLICT (id) DO NOTHING;
  IF NOT FOUND THEN RETURN 'access'; END IF;
  RETURN 'saved';
END;
$$;

NOTIFY pgrst, 'reload schema';
COMMIT;
