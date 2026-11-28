BEGIN;

DO $$ BEGIN
  IF current_user IN ('anon','authenticated','service_role','authenticator') THEN
    RAISE EXCEPTION 'Use the trusted migration owner';
  END IF;
END $$;

-- Learner content is served by the authorized application, not directly by PostgREST.
REVOKE SELECT, DELETE ON public.explore_saved_guides FROM PUBLIC, anon, authenticated;
DROP POLICY explore_saved_guides_read ON public.explore_saved_guides;
DROP POLICY explore_saved_guides_remove ON public.explore_saved_guides;

-- Keep CMS administration on its existing session and caregiver lifecycle policy.
ALTER POLICY explore_editions_read ON public.explore_lesson_editions
  USING ((SELECT public.is_explore_admin()));
GRANT SELECT (lesson_id, language, version, content, published_at)
  ON public.explore_lesson_editions TO service_role;

-- The restrictive Storage guard already delegates to this function. Only CMS
-- administrators read directly; learners receive approved media via the app.
CREATE OR REPLACE FUNCTION public.can_read_explore_media(object_name text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.is_explore_admin();
$$;

-- Old app generation never supplied curated provenance. The app still verifies
-- the exact reviewed content before it serves or saves a snapshot.
CREATE FUNCTION public.read_explore_guides(p_profile_id text, p_auth_user_id uuid, p_id uuid DEFAULT NULL)
RETURNS TABLE(id uuid, saved_at timestamptz, guide jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT s.id, s.saved_at, s.guide
  FROM public.explore_saved_guides s
  JOIN public.profiles p ON p.id = s.profile_id
  JOIN auth.users u ON u.id = p.end_user_auth_id AND u.is_anonymous IS TRUE AND u.deleted_at IS NULL
  WHERE p.id = p_profile_id AND u.id = p_auth_user_id
    AND (p_id IS NULL OR s.id = p_id)
    AND jsonb_typeof(s.guide->'curated') = 'object'
  ORDER BY s.saved_at DESC, s.id
  LIMIT 30;
$$;

CREATE FUNCTION public.remove_explore_guide(p_profile_id text, p_auth_user_id uuid, p_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM 1 FROM public.profiles WHERE id = p_profile_id AND end_user_auth_id = p_auth_user_id FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_auth_user_id AND is_anonymous IS TRUE AND deleted_at IS NULL) THEN RETURN false; END IF;
  DELETE FROM public.explore_saved_guides WHERE profile_id = p_profile_id AND id = p_id
    AND jsonb_typeof(guide->'curated') = 'object';
  RETURN true;
END;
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
  v_id := (p_guide->>'id')::uuid;
  IF EXISTS (SELECT 1 FROM public.explore_saved_guides WHERE id = v_id) THEN
    IF EXISTS (SELECT 1 FROM public.explore_saved_guides WHERE id = v_id AND profile_id = p_profile_id
      AND jsonb_typeof(guide->'curated') = 'object') THEN RETURN 'saved'; END IF;
    RETURN 'access';
  END IF;
  IF (SELECT count(*) FROM public.explore_saved_guides WHERE profile_id = p_profile_id
    AND jsonb_typeof(guide->'curated') = 'object') >= 30 THEN RETURN 'limit'; END IF;
  INSERT INTO public.explore_saved_guides(id, profile_id, title, language, guide)
    VALUES (v_id, p_profile_id, p_guide->'guide'->>'title', p_guide->>'language', p_guide)
    ON CONFLICT (id) DO NOTHING;
  IF NOT FOUND THEN RETURN 'access'; END IF;
  RETURN 'saved';
END;
$$;

REVOKE ALL ON FUNCTION public.read_explore_guides(text,uuid,uuid), public.remove_explore_guide(text,uuid,uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.read_explore_guides(text,uuid,uuid), public.remove_explore_guide(text,uuid,uuid)
  TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
