BEGIN;

CREATE FUNCTION public.set_companion_access_pin(
  p_profile_id text,
  p_code_verifier bytea
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF p_profile_id IS NULL OR pg_catalog.btrim(p_profile_id) = '' THEN
    RAISE EXCEPTION 'A profile ID is required.'
      USING ERRCODE = '22023';
  END IF;

  IF p_code_verifier IS NULL OR pg_catalog.octet_length(p_code_verifier) <> 32 THEN
    RAISE EXCEPTION 'A 32-byte code verifier is required.'
      USING ERRCODE = '22023';
  END IF;

  -- Lock the profile first in both functions so concurrent set/revoke calls
  -- serialize in the same order and cannot leave mismatched state.
  PERFORM 1
    FROM public.profiles AS profile
   WHERE profile.id = p_profile_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found.'
      USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.profiles
     SET end_user_auth_id = NULL
   WHERE id = p_profile_id;

  INSERT INTO public.companion_access_codes (
    profile_id,
    code_verifier,
    issued_at
  )
  VALUES (
    p_profile_id,
    p_code_verifier,
    pg_catalog.now()
  )
  ON CONFLICT (profile_id) DO UPDATE
    SET code_verifier = EXCLUDED.code_verifier,
        issued_at = pg_catalog.now();
END;
$function$;

CREATE FUNCTION public.revoke_companion_access(
  p_profile_id text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF p_profile_id IS NULL OR pg_catalog.btrim(p_profile_id) = '' THEN
    RAISE EXCEPTION 'A profile ID is required.'
      USING ERRCODE = '22023';
  END IF;

  PERFORM 1
    FROM public.profiles AS profile
   WHERE profile.id = p_profile_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found.'
      USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM public.companion_access_codes
   WHERE profile_id = p_profile_id;

  UPDATE public.profiles
     SET end_user_auth_id = NULL
   WHERE id = p_profile_id;
END;
$function$;

REVOKE ALL PRIVILEGES ON FUNCTION public.set_companion_access_pin(text, bytea)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL PRIVILEGES ON FUNCTION public.revoke_companion_access(text)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.set_companion_access_pin(text, bytea)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.revoke_companion_access(text)
  TO service_role;

COMMENT ON FUNCTION public.set_companion_access_pin(text, bytea) IS
  'Atomically replaces a profile access PIN verifier and clears any mapped end-user Auth identity. Execute only through a trusted server path.';
COMMENT ON FUNCTION public.revoke_companion_access(text) IS
  'Atomically revokes a profile access PIN and clears any mapped end-user Auth identity. Execute only through a trusted server path.';

COMMIT;
