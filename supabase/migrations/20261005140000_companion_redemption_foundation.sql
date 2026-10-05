BEGIN;

-- The singleton bounds admission storage regardless of submitted identifiers.
CREATE TABLE public.companion_redemption_global_limit (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton IS TRUE),
  window_started_at timestamp with time zone NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  submissions integer NOT NULL DEFAULT 0 CHECK (submissions BETWEEN 0 AND 100)
);
INSERT INTO public.companion_redemption_global_limit (singleton) VALUES (true);
ALTER TABLE public.companion_redemption_global_limit ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.companion_redemption_global_limit
  FROM PUBLIC, anon, authenticated;

-- Target budgets live on existing private access rows: no unknown-target rows,
-- no submitted identifiers or verifier values in a separate limiter table.
ALTER TABLE public.companion_access_codes
  ADD COLUMN redemption_window_started_at timestamp with time zone,
  ADD COLUMN redemption_submissions integer NOT NULL DEFAULT 0
    CHECK (redemption_submissions BETWEEN 0 AND 5),
  ADD COLUMN credential_version uuid NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  ADD CONSTRAINT companion_access_codes_redemption_window_check CHECK (
    (redemption_window_started_at IS NULL AND redemption_submissions = 0)
    OR (redemption_window_started_at IS NOT NULL AND redemption_submissions > 0)
  );

COMMENT ON TABLE public.companion_redemption_global_limit IS
  'Private singleton MVP admission budget: 100 submissions per 15-minute database-time window. Not a production-scale or IP-based limiter.';
COMMENT ON COLUMN public.companion_access_codes.credential_version IS
  'Private generation marker, rotated on every PIN set, including setting the same PIN. Invalidates pending redemption after reset.';
COMMENT ON COLUMN public.companion_access_codes.redemption_submissions IS
  'Private target admission budget: 5 submissions per 15-minute database-time window. PIN changes and successful claims do not reset it.';

CREATE FUNCTION public.admit_companion_redemption(p_pairing_id text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_now timestamp with time zone;
  v_global public.companion_redemption_global_limit%ROWTYPE;
  v_target public.companion_access_codes%ROWTYPE;
BEGIN
  -- Global lock/admission ALWAYS precedes lookup of any pairing target.
  SELECT * INTO v_global
    FROM public.companion_redemption_global_limit
   WHERE singleton IS TRUE
   FOR UPDATE;
  IF NOT FOUND THEN
    -- Missing/corrupt limiter infrastructure must never allow admission.
    RAISE EXCEPTION 'Redemption admission unavailable.';
  END IF;

  v_now := pg_catalog.clock_timestamp();
  IF v_now >= v_global.window_started_at + interval '15 minutes' THEN
    UPDATE public.companion_redemption_global_limit
       SET window_started_at = v_now, submissions = 1
     WHERE singleton IS TRUE;
  ELSIF v_global.submissions >= 100 THEN
    RETURN false;
  ELSE
    UPDATE public.companion_redemption_global_limit
       SET submissions = submissions + 1
     WHERE singleton IS TRUE;
  END IF;

  -- Invalid/unknown targets consume global admission, but allocate no rows.
  IF p_pairing_id IS NULL OR pg_catalog.octet_length(p_pairing_id) <> 43 THEN
    RETURN true;
  END IF;
  SELECT * INTO v_target
    FROM public.companion_access_codes
   WHERE pairing_id = p_pairing_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RETURN true;
  END IF;

  v_now := pg_catalog.clock_timestamp();
  IF v_target.redemption_window_started_at IS NULL
     OR v_now >= v_target.redemption_window_started_at + interval '15 minutes' THEN
    UPDATE public.companion_access_codes
       SET redemption_window_started_at = v_now, redemption_submissions = 1
     WHERE profile_id = v_target.profile_id;
  ELSIF v_target.redemption_submissions >= 5 THEN
    RETURN false;
  ELSE
    UPDATE public.companion_access_codes
       SET redemption_submissions = redemption_submissions + 1
     WHERE profile_id = v_target.profile_id;
  END IF;
  RETURN true;
END;
$function$;

-- Trusted precheck only: no profile data or verifier is returned. Its caller
-- must first commit admission, then calculate the PIN HMAC server-side.
CREATE FUNCTION public.precheck_companion_redemption(
  p_pairing_id text,
  p_code_verifier bytea
)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT access.credential_version
    FROM public.companion_access_codes AS access
    JOIN public.profiles AS profile ON profile.id = access.profile_id
   WHERE access.pairing_id = p_pairing_id
     AND access.code_verifier = p_code_verifier
     AND pg_catalog.octet_length(p_code_verifier) = 32
     AND profile.end_user_auth_id IS NULL;
$function$;

CREATE FUNCTION public.redeem_companion_access(
  p_pairing_id text,
  p_code_verifier bytea,
  p_credential_version uuid,
  p_end_user_auth_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_profile_id text;
BEGIN
  IF p_pairing_id IS NULL OR pg_catalog.octet_length(p_pairing_id) <> 43
     OR p_code_verifier IS NULL OR pg_catalog.octet_length(p_code_verifier) <> 32
     OR p_credential_version IS NULL OR p_end_user_auth_id IS NULL THEN
    RETURN false;
  END IF;

  -- Resolve without a row lock, then lock profile first, as set/revoke do.
  SELECT profile_id INTO v_profile_id
    FROM public.companion_access_codes WHERE pairing_id = p_pairing_id;
  IF NOT FOUND THEN RETURN false; END IF;

  PERFORM 1 FROM public.profiles
   WHERE id = v_profile_id AND end_user_auth_id IS NULL
   FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;

  -- Recheck everything AFTER the profile lock. Even a reset to the same PIN
  -- rotates the generation; revoke/recreation cannot reuse a stale candidate.
  PERFORM 1 FROM public.companion_access_codes
   WHERE profile_id = v_profile_id
     AND pairing_id = p_pairing_id
     AND code_verifier = p_code_verifier
     AND credential_version = p_credential_version
   FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;

  -- Service caller supplies a UID obtained from verified Auth, never a client
  -- boolean. Recheck Auth's authoritative anonymous flag and deletion state.
  PERFORM 1 FROM auth.users
   WHERE id = p_end_user_auth_id
     AND is_anonymous IS TRUE AND deleted_at IS NULL
   FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;

  BEGIN
    UPDATE public.profiles SET end_user_auth_id = p_end_user_auth_id
     WHERE id = v_profile_id AND end_user_auth_id IS NULL;
    RETURN FOUND;
  EXCEPTION WHEN unique_violation THEN
    -- One UID may not claim multiple profiles; keep ordinary failures uniform.
    RETURN false;
  END;
END;
$function$;

CREATE FUNCTION public.release_companion_access(p_end_user_auth_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_profile_id text;
BEGIN
  IF p_end_user_auth_id IS NULL THEN RETURN false; END IF;
  SELECT id INTO v_profile_id FROM public.profiles
   WHERE end_user_auth_id = p_end_user_auth_id FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;

  PERFORM 1 FROM auth.users
   WHERE id = p_end_user_auth_id
     AND is_anonymous IS TRUE AND deleted_at IS NULL
   FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;

  UPDATE public.profiles SET end_user_auth_id = NULL
   WHERE id = v_profile_id AND end_user_auth_id = p_end_user_auth_id;
  -- No access-row write: identifier, verifier, generation and budget survive.
  RETURN FOUND;
END;
$function$;

-- Preserve set/revoke locking, pairing ID stability and mapping clearing.
CREATE OR REPLACE FUNCTION public.set_companion_access_pin(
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
    pairing_id,
    issued_at
  )
  VALUES (
    p_profile_id,
    p_code_verifier,
    DEFAULT,
    pg_catalog.now()
  )
  -- A PIN change preserves the existing pairing identifier.
  ON CONFLICT (profile_id) DO UPDATE
    SET code_verifier = EXCLUDED.code_verifier,
        issued_at = pg_catalog.now(),
        credential_version = EXCLUDED.credential_version;
END;
$function$;

REVOKE ALL PRIVILEGES ON FUNCTION public.admit_companion_redemption(text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admit_companion_redemption(text) TO service_role;

REVOKE ALL PRIVILEGES ON FUNCTION public.precheck_companion_redemption(text, bytea)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.precheck_companion_redemption(text, bytea) TO service_role;

REVOKE ALL PRIVILEGES ON FUNCTION public.redeem_companion_access(text, bytea, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_companion_access(text, bytea, uuid, uuid) TO service_role;

REVOKE ALL PRIVILEGES ON FUNCTION public.release_companion_access(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_companion_access(uuid) TO service_role;

REVOKE ALL PRIVILEGES ON FUNCTION public.set_companion_access_pin(text, bytea)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_companion_access_pin(text, bytea) TO service_role;

COMMENT ON FUNCTION public.redeem_companion_access(text, bytea, uuid, uuid) IS
  'Trusted final claim after persistent admission and PIN precheck. Requires a verified anonymous session UID; never replaces an existing mapping.';
COMMENT ON FUNCTION public.release_companion_access(uuid) IS
  'Trusted release for the UID of the verified current anonymous session only; preserves access credentials and budgets.';

COMMIT;
