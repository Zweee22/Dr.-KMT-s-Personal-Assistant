-- Coordinated rollback only. Restores the former direct reads and quota behavior.
BEGIN;

DO $$ BEGIN
  IF current_user IN ('anon','authenticated','service_role','authenticator') THEN
    RAISE EXCEPTION 'Use the trusted migration owner';
  END IF;
END $$;

DROP FUNCTION public.read_explore_guides(text,uuid,uuid);
DROP FUNCTION public.remove_explore_guide(text,uuid,uuid);

GRANT SELECT, DELETE ON public.explore_saved_guides TO authenticated;
GRANT ALL ON public.explore_saved_guides TO service_role;
CREATE POLICY explore_saved_guides_read ON public.explore_saved_guides FOR SELECT TO authenticated
  USING (((SELECT auth.jwt())->>'is_anonymous')::boolean IS TRUE AND EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = profile_id AND p.end_user_auth_id = (SELECT auth.uid())
  ));
CREATE POLICY explore_saved_guides_remove ON public.explore_saved_guides FOR DELETE TO authenticated
  USING (((SELECT auth.jwt())->>'is_anonymous')::boolean IS TRUE AND EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = profile_id AND p.end_user_auth_id = (SELECT auth.uid())
  ));

ALTER POLICY explore_editions_read ON public.explore_lesson_editions USING (true);
REVOKE SELECT (lesson_id, language, version, content, published_at)
  ON public.explore_lesson_editions FROM service_role;

CREATE OR REPLACE FUNCTION public.can_read_explore_media(object_name text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT auth.uid() IS NOT NULL AND (
  public.is_explore_admin()
  OR EXISTS (SELECT 1 FROM public.explore_lesson_editions e WHERE
   e.content->'guide'->'steps' @> jsonb_build_array(jsonb_build_object('media',jsonb_build_object('key',object_name))))
  OR EXISTS (SELECT 1 FROM public.explore_saved_guides s JOIN public.profiles p ON p.id=s.profile_id
   WHERE p.end_user_auth_id=auth.uid() AND s.guide->'guide'->'steps' @> jsonb_build_array(jsonb_build_object('media',jsonb_build_object('key',object_name))))
 );
$$;

CREATE OR REPLACE FUNCTION public.save_explore_guide(p_profile_id text, p_auth_user_id uuid, p_guide jsonb)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_id uuid;
BEGIN
  PERFORM 1 FROM public.profiles WHERE id = p_profile_id AND end_user_auth_id = p_auth_user_id FOR UPDATE;
  IF NOT FOUND THEN RETURN 'access'; END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_auth_user_id AND is_anonymous IS TRUE) THEN RETURN 'access'; END IF;
  IF p_guide IS NULL OR jsonb_typeof(p_guide) <> 'object' OR octet_length(p_guide::text) > 262144
    OR (p_guide->>'version') IS DISTINCT FROM '1' OR p_guide->'guide'->>'kind' IS DISTINCT FROM 'guide'
    OR p_guide->>'language' NOT IN ('en','my') THEN RAISE EXCEPTION 'Invalid guide'; END IF;
  v_id := (p_guide->>'id')::uuid;
  IF EXISTS (SELECT 1 FROM public.explore_saved_guides WHERE id = v_id AND profile_id = p_profile_id) THEN RETURN 'saved'; END IF;
  IF (SELECT count(*) FROM public.explore_saved_guides WHERE profile_id = p_profile_id) >= 30 THEN RETURN 'limit'; END IF;
  INSERT INTO public.explore_saved_guides(id, profile_id, title, language, guide)
    VALUES (v_id, p_profile_id, p_guide->'guide'->>'title', p_guide->>'language', p_guide);
  RETURN 'saved';
END;
$$;

NOTIFY pgrst, 'reload schema';
COMMIT;
