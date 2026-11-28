BEGIN;

CREATE TABLE public.explore_recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  lesson_id text NOT NULL,
  language text NOT NULL,
  version integer NOT NULL,
  shared_by uuid NOT NULL,
  shared_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (lesson_id, language, version)
    REFERENCES public.explore_lesson_editions (lesson_id, language, version),
  UNIQUE (profile_id, lesson_id, language, version)
);
ALTER TABLE public.explore_recommendations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.explore_recommendations FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.explore_recommendations TO service_role;

CREATE FUNCTION public.share_explore_edition(p_profile_id text, p_lesson_id text, p_language text, p_version integer)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE recommendation_id uuid;
BEGIN
  PERFORM 1 FROM public.profiles WHERE id = p_profile_id AND caregiver_id = auth.uid()
    AND p_language = CASE WHEN trim(language) ~* '^(my([-_]|$)|burmese|myanmar|မြန်မာ)' THEN 'my' ELSE 'en' END
    FOR UPDATE;
  IF NOT FOUND OR NOT public.is_approved_caregiver() THEN RETURN NULL; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.explore_lesson_editions e
    WHERE e.lesson_id = p_lesson_id AND e.language = p_language AND e.version = p_version
      AND e.content->'version' = to_jsonb(e.version)
      AND public.explore_lesson_structure_valid(e.content, e.lesson_id, e.language)
      AND (e.content->>'reviewDue') >= to_char(current_timestamp AT TIME ZONE 'UTC', 'YYYY-MM-DD')
  ) THEN RETURN NULL; END IF;
  INSERT INTO public.explore_recommendations(profile_id, lesson_id, language, version, shared_by)
  VALUES (p_profile_id, p_lesson_id, p_language, p_version, auth.uid())
  ON CONFLICT (profile_id, lesson_id, language, version) DO NOTHING
  RETURNING id INTO recommendation_id;
  IF recommendation_id IS NULL THEN
    SELECT id INTO recommendation_id FROM public.explore_recommendations
    WHERE profile_id = p_profile_id AND lesson_id = p_lesson_id AND language = p_language AND version = p_version;
  END IF;
  RETURN recommendation_id;
END;
$$;

CREATE FUNCTION public.withdraw_explore_recommendation(p_profile_id text, p_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM 1 FROM public.profiles WHERE id = p_profile_id AND caregiver_id = auth.uid() FOR UPDATE;
  IF NOT FOUND OR NOT public.is_approved_caregiver() THEN RETURN false; END IF;
  DELETE FROM public.explore_recommendations WHERE profile_id = p_profile_id AND id = p_id;
  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.share_explore_edition(text,text,text,integer),
  public.withdraw_explore_recommendation(text,uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.share_explore_edition(text,text,text,integer),
  public.withdraw_explore_recommendation(text,uuid) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
