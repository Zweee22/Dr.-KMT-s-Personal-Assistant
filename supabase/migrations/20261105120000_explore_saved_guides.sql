BEGIN;
CREATE TABLE public.explore_saved_guides (
  id uuid PRIMARY KEY,
  profile_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 180),
  language text NOT NULL CHECK (language IN ('en', 'my')),
  saved_at timestamptz NOT NULL DEFAULT now(),
  guide jsonb NOT NULL CHECK (jsonb_typeof(guide) = 'object' AND octet_length(guide::text) <= 262144)
);
CREATE INDEX explore_saved_guides_profile_saved ON public.explore_saved_guides(profile_id, saved_at DESC);
ALTER TABLE public.explore_saved_guides ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.explore_saved_guides FROM PUBLIC, anon, authenticated;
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
-- Only the application server may insert authenticated, signed generation snapshots.
-- Lock the stable profile to serialize saves with other saves and PIN release/remapping.
CREATE FUNCTION public.save_explore_guide(p_profile_id text, p_auth_user_id uuid, p_guide jsonb)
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
REVOKE ALL ON FUNCTION public.save_explore_guide(text, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_explore_guide(text, uuid, jsonb) TO service_role;
COMMIT;
