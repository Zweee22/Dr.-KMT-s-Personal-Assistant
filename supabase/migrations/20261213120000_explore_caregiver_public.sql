BEGIN;

-- One public edition per caregiver course; no row (or withdrawn_at set) means not public.
CREATE TABLE public.explore_caregiver_public_editions (
  course_id text PRIMARY KEY,
  edition_id uuid NOT NULL REFERENCES public.explore_private_editions(id),
  owner_id uuid NOT NULL,
  language text NOT NULL CHECK (language IN ('en','my')),
  author_name text NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  withdrawn_at timestamptz,
  withdrawn_by uuid
);

ALTER TABLE public.explore_caregiver_public_editions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.explore_caregiver_public_editions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.explore_caregiver_public_editions TO service_role;

-- Called by the app with the service role after it resolved the caregiver session.
CREATE FUNCTION public.set_caregiver_public_edition(p_owner uuid, p_course text, p_edition uuid, p_public boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE author text; e public.explore_private_editions;
BEGIN
  SELECT a.display_name INTO author FROM private.caregiver_accounts a JOIN auth.users u ON u.id = a.auth_user_id
  WHERE a.auth_user_id = p_owner AND a.status = 'approved' AND u.is_anonymous IS FALSE
    AND u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL;
  IF NOT FOUND THEN RETURN false; END IF;

  IF p_public IS FALSE THEN
    UPDATE public.explore_caregiver_public_editions SET withdrawn_at = now(), withdrawn_by = p_owner
    WHERE course_id = p_course AND owner_id = p_owner AND withdrawn_at IS NULL;
    RETURN FOUND;
  END IF;
  IF p_public IS DISTINCT FROM true THEN RETURN false; END IF;

  SELECT * INTO e FROM public.explore_private_editions
  WHERE id = p_edition AND owner_id = p_owner AND course_id = p_course AND state = 'active'
    AND content->>'reviewDue' >= to_char(current_timestamp AT TIME ZONE 'UTC', 'YYYY-MM-DD');
  IF NOT FOUND THEN RETURN false; END IF;

  INSERT INTO public.explore_caregiver_public_editions AS current_row (course_id, edition_id, owner_id, language, author_name)
  VALUES (p_course, e.id, p_owner, e.language, author)
  ON CONFLICT (course_id) DO UPDATE SET edition_id = EXCLUDED.edition_id, language = EXCLUDED.language,
    author_name = EXCLUDED.author_name, published_at = now(), withdrawn_at = NULL, withdrawn_by = NULL
  -- Only the owner's own (or a suspension's) withdrawal can be undone; an admin's stays.
  WHERE current_row.owner_id = EXCLUDED.owner_id
    AND (current_row.withdrawn_by IS NULL OR current_row.withdrawn_by = current_row.owner_id);
  RETURN FOUND;
END;
$$;

CREATE FUNCTION public.withdraw_caregiver_public_edition(p_course text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF public.is_explore_admin() IS NOT TRUE THEN RETURN false; END IF;
  UPDATE public.explore_caregiver_public_editions SET withdrawn_at = now(), withdrawn_by = auth.uid()
  WHERE course_id = p_course AND withdrawn_at IS NULL;
  RETURN FOUND;
END;
$$;

-- A caregiver who stops being approved (suspended, removed) loses their public lessons; withdrawn_by NULL lets them republish if reinstated.
CREATE FUNCTION private.withdraw_public_lessons_of_unapproved_caregiver() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.explore_caregiver_public_editions SET withdrawn_at = now(), withdrawn_by = NULL
  WHERE owner_id = OLD.auth_user_id AND withdrawn_at IS NULL;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION private.withdraw_public_lessons_of_unapproved_caregiver() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER withdraw_public_lessons_when_unapproved
  AFTER UPDATE OF status ON private.caregiver_accounts
  FOR EACH ROW WHEN (NEW.status IS DISTINCT FROM 'approved') EXECUTE FUNCTION private.withdraw_public_lessons_of_unapproved_caregiver();
CREATE TRIGGER withdraw_public_lessons_when_removed
  AFTER DELETE ON private.caregiver_accounts
  FOR EACH ROW EXECUTE FUNCTION private.withdraw_public_lessons_of_unapproved_caregiver();

REVOKE ALL ON FUNCTION public.set_caregiver_public_edition(uuid,text,uuid,boolean), public.withdraw_caregiver_public_edition(text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.set_caregiver_public_edition(uuid,text,uuid,boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.withdraw_caregiver_public_edition(text) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
