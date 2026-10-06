BEGIN;

-- Browser roles never need TRUNCATE. Preserve all ordinary CRUD privileges
-- and policies; PUBLIC is included to prevent inherited access through it.
REVOKE TRUNCATE ON TABLE
  public.profiles,
  public.health_info,
  public.healthcare_contacts,
  public.emergency_contacts,
  public.home_services,
  public.memories,
  public.messages,
  public.reference_photos
FROM PUBLIC, anon, authenticated;

-- The server supplies a getUser()-verified UID and the profile resolved before
-- generation. Recheck both here so a released/replaced mapping cannot receive
-- a stale response. Browser callers cannot invoke this trusted operation.
CREATE FUNCTION public.persist_companion_end_user_exchange(
  p_end_user_auth_id uuid,
  p_expected_profile_id text,
  p_user_message text,
  p_assistant_message text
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

  -- Empty user text remains valid for existing image-only chat exchanges.
  -- One statement makes the pair atomic, including on insert errors. Retain
  -- schema defaults: equal transaction timestamps and existing role ordering.
  INSERT INTO public.messages (user_id, role, content)
    VALUES (p_expected_profile_id, 'user', p_user_message),
           (p_expected_profile_id, 'assistant', p_assistant_message);
  RETURN true;
END;
$function$;

REVOKE ALL PRIVILEGES ON FUNCTION
  public.persist_companion_end_user_exchange(uuid, text, text, text)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.persist_companion_end_user_exchange(uuid, text, text, text)
TO service_role;

COMMIT;
