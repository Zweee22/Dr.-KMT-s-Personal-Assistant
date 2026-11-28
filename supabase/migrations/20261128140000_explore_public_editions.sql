BEGIN;

-- An absent row means no public approval. Publication in the CMS is independent.
CREATE TABLE public.explore_public_editions (
  lesson_id text NOT NULL,
  language text NOT NULL,
  version integer NOT NULL,
  approved_by uuid NOT NULL,
  approved_at timestamptz NOT NULL DEFAULT now(),
  withdrawn_at timestamptz,
  PRIMARY KEY (lesson_id, language),
  FOREIGN KEY (lesson_id, language, version)
    REFERENCES public.explore_lesson_editions (lesson_id, language, version)
);

ALTER TABLE public.explore_public_editions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.explore_public_editions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT (lesson_id, language, version, withdrawn_at) ON public.explore_public_editions TO service_role;

CREATE FUNCTION public.set_explore_public_edition(
  p_lesson_id text, p_language text, p_version integer, p_make_public boolean, p_review_confirmed boolean
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_explore_admin() THEN RETURN false; END IF;

  IF p_make_public IS FALSE THEN
    UPDATE public.explore_public_editions SET withdrawn_at = now()
    WHERE lesson_id = p_lesson_id AND language = p_language AND version = p_version
      AND withdrawn_at IS NULL;
    RETURN FOUND;
  END IF;

  IF p_make_public IS DISTINCT FROM true OR p_review_confirmed IS DISTINCT FROM true OR NOT EXISTS (
    SELECT 1 FROM public.explore_lesson_editions e
    WHERE e.lesson_id = p_lesson_id AND e.language = p_language AND e.version = p_version
      AND e.content->'version' = to_jsonb(e.version)
      AND public.explore_lesson_structure_valid(e.content, e.lesson_id, e.language)
      AND e.content->>'reviewDue' >= to_char(current_timestamp AT TIME ZONE 'UTC', 'YYYY-MM-DD')
  ) THEN RETURN false; END IF;

  INSERT INTO public.explore_public_editions AS current_approval
    (lesson_id, language, version, approved_by)
  VALUES (p_lesson_id, p_language, p_version, auth.uid())
  ON CONFLICT (lesson_id, language) DO UPDATE SET
    version = EXCLUDED.version, approved_by = EXCLUDED.approved_by,
    approved_at = now(), withdrawn_at = NULL
  WHERE current_approval.version <= EXCLUDED.version;
  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.set_explore_public_edition(text,text,integer,boolean,boolean)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.set_explore_public_edition(text,text,integer,boolean,boolean) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
