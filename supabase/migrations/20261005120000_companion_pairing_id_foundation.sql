BEGIN;

-- Confirmed live: pgcrypto provides extensions.gen_random_bytes(integer).
-- Fail before changing schema if that prerequisite is absent in another project.
DO $prerequisite$
BEGIN
  IF pg_catalog.to_regprocedure('extensions.gen_random_bytes(integer)') IS NULL THEN
    RAISE EXCEPTION 'Required extensions.gen_random_bytes(integer) is unavailable.';
  END IF;
END;
$prerequisite$;

ALTER TABLE public.companion_access_codes
  DROP CONSTRAINT companion_access_codes_code_verifier_key;

-- Add nullable first, then backfill before enforcing NOT NULL.
ALTER TABLE public.companion_access_codes
  ADD COLUMN pairing_id text;

UPDATE public.companion_access_codes
   SET pairing_id = pg_catalog.rtrim(
     pg_catalog.translate(
       pg_catalog.encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'
     ), '='
   );

ALTER TABLE public.companion_access_codes
  ALTER COLUMN pairing_id SET DEFAULT pg_catalog.rtrim(
    pg_catalog.translate(
      pg_catalog.encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'
    ), '='
  ),
  ALTER COLUMN pairing_id SET NOT NULL,
  ADD CONSTRAINT companion_access_codes_pairing_id_key UNIQUE (pairing_id),
  -- 32 bytes encode to 43 unpadded base64url characters. Restrict the final
  -- character too, ensuring the unused trailing bits are zero (canonical form).
  ADD CONSTRAINT companion_access_codes_pairing_id_check CHECK (
    pg_catalog.octet_length(pairing_id) = 43
    AND pairing_id COLLATE pg_catalog."C" ~ '^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$'
  );

COMMENT ON TABLE public.companion_access_codes IS
  'Private profile pairing identifiers and server-keyed PIN verifiers. A pairing identifier selects a profile; it never grants access.';
COMMENT ON COLUMN public.companion_access_codes.code_verifier IS
  '32-byte HMAC-SHA-256 verifier over the caregiver-chosen PIN using a dedicated server-only secret. Different profiles may share the same PIN/verifier.';
COMMENT ON COLUMN public.companion_access_codes.pairing_id IS
  '32 cryptographically random bytes encoded as canonical unpadded base64url. Identifier only, not an authentication credential; preserved on PIN change and destroyed on revocation.';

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
        issued_at = pg_catalog.now();
END;
$function$;

-- CREATE OR REPLACE retains existing ownership and privileges. Explicitly
-- retain the browser-role restriction and trusted service-role execution.
REVOKE ALL PRIVILEGES ON FUNCTION public.set_companion_access_pin(text, bytea)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_companion_access_pin(text, bytea)
  TO service_role;

COMMENT ON FUNCTION public.set_companion_access_pin(text, bytea) IS
  'Atomically creates or replaces a profile PIN verifier and clears its mapped end-user Auth identity. First issuance generates a pairing identifier; PIN changes preserve it. Trusted server path only.';

-- Existing revoke_companion_access deletes the entire access row and clears
-- the mapping under the same profile lock. Table RLS/grants remain unchanged.
COMMIT;
