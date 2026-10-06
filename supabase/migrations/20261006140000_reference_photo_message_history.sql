BEGIN;

-- Existing history remains text-only; never infer attachments from its content.
ALTER TABLE public.messages ADD COLUMN reference_photo_id uuid NULL;
ALTER TABLE public.reference_photos
  ADD CONSTRAINT reference_photos_user_id_id_key UNIQUE (user_id, id);
ALTER TABLE public.messages
  ADD CONSTRAINT messages_reference_photo_id_fkey
    FOREIGN KEY (reference_photo_id) REFERENCES public.reference_photos(id)
    ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED,
  ADD CONSTRAINT messages_reference_photo_profile_fkey
    FOREIGN KEY (user_id, reference_photo_id)
    REFERENCES public.reference_photos(user_id, id)
    ON DELETE SET NULL (reference_photo_id),
  ADD CONSTRAINT messages_reference_photo_assistant_check
    CHECK (reference_photo_id IS NULL OR role IS NOT DISTINCT FROM 'assistant');
-- Defer the standalone existence check so profile-delete cascades can clear
-- both the profile and photo associations in either trigger order. The
-- composite FK still rejects wrong/missing photos immediately for scoped rows.
-- The single-column FK also clears associations on orphaned messages whose
-- profile FK previously set user_id to NULL. The composite FK enforces scope.
CREATE INDEX messages_reference_photo_id_idx ON public.messages(reference_photo_id)
  WHERE reference_photo_id IS NOT NULL;

CREATE FUNCTION public.persist_companion_end_user_exchange(
  p_end_user_auth_id uuid,
  p_expected_profile_id text,
  p_user_message text,
  p_assistant_message text,
  p_reference_photo_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF p_end_user_auth_id IS NULL
     OR p_expected_profile_id IS NULL OR p_expected_profile_id = ''
     OR p_user_message IS NULL
     OR p_assistant_message IS NULL
     OR pg_catalog.btrim(p_assistant_message) = '' THEN
    RETURN false;
  END IF;

  -- Match set/revoke/release/claim: lock the profile before the Auth row.
  -- PostgreSQL rechecks the mapping after waiting for a concurrent updater.
  PERFORM 1 FROM public.profiles
   WHERE id = p_expected_profile_id
     AND end_user_auth_id = p_end_user_auth_id
   FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;

  PERFORM 1 FROM auth.users
   WHERE id = p_end_user_auth_id
     AND is_anonymous IS TRUE AND deleted_at IS NULL
   FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;

  IF p_reference_photo_id IS NOT NULL THEN
    PERFORM 1 FROM public.reference_photos
     WHERE id = p_reference_photo_id AND user_id = p_expected_profile_id
     FOR SHARE;
    IF NOT FOUND THEN RETURN false; END IF;
  END IF;

  -- Empty user text remains valid for existing image-only chat exchanges.
  -- One statement makes the pair atomic, including on insert errors. Retain
  -- schema defaults: equal transaction timestamps and existing role ordering.
  INSERT INTO public.messages (user_id, role, content, reference_photo_id)
    VALUES (p_expected_profile_id, 'user', p_user_message, NULL),
           (p_expected_profile_id, 'assistant', p_assistant_message, p_reference_photo_id);
  RETURN true;
END;
$function$;

REVOKE ALL PRIVILEGES ON FUNCTION
  public.persist_companion_end_user_exchange(uuid, text, text, text, uuid)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.persist_companion_end_user_exchange(uuid, text, text, text, uuid)
TO service_role;

-- Keep four-argument callers compatible, with exactly the same guarded path.
CREATE OR REPLACE FUNCTION public.persist_companion_end_user_exchange(
  p_end_user_auth_id uuid,
  p_expected_profile_id text,
  p_user_message text,
  p_assistant_message text
)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT public.persist_companion_end_user_exchange(
    p_end_user_auth_id, p_expected_profile_id, p_user_message, p_assistant_message, NULL::uuid
  );
$function$;
REVOKE ALL PRIVILEGES ON FUNCTION public.persist_companion_end_user_exchange(uuid,text,text,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.persist_companion_end_user_exchange(uuid,text,text,text)
  TO service_role;

COMMIT;
