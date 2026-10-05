-- Run with an administrative SQL connection after the forward migration.
-- All fixtures (including synthetic Auth rows, never real Auth sessions) roll back.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;

DO $tests$
DECLARE
  v_profile_a text := '__redemption_test_' || pg_catalog.gen_random_uuid()::text;
  v_profile_b text := '__redemption_test_' || pg_catalog.gen_random_uuid()::text;
  v_anon_a uuid := pg_catalog.gen_random_uuid();
  v_anon_b uuid := pg_catalog.gen_random_uuid();
  v_permanent uuid := pg_catalog.gen_random_uuid();
  v_pairing_a text;
  v_pairing_b text;
  v_verifier_a bytea := extensions.gen_random_bytes(32);
  v_verifier_b bytea := extensions.gen_random_bytes(32);
  v_wrong bytea := extensions.gen_random_bytes(32);
  v_version uuid;
  v_new_version uuid;
  v_before jsonb;
  v_after jsonb;
  v_count bigint;
  v_function text;
  v_role text;
  v_privilege text;
  v_i integer;
BEGIN
  INSERT INTO auth.users (id, aud, role, is_anonymous)
    VALUES (v_anon_a, 'authenticated', 'authenticated', true),
           (v_anon_b, 'authenticated', 'authenticated', true),
           (v_permanent, 'authenticated', 'authenticated', false);
  INSERT INTO public.profiles (id) VALUES (v_profile_a), (v_profile_b);
  PERFORM public.set_companion_access_pin(v_profile_a, v_verifier_a);
  PERFORM public.set_companion_access_pin(v_profile_b, v_verifier_b);
  SELECT pairing_id INTO v_pairing_a FROM public.companion_access_codes WHERE profile_id = v_profile_a;
  SELECT pairing_id INTO v_pairing_b FROM public.companion_access_codes WHERE profile_id = v_profile_b;

  UPDATE public.companion_redemption_global_limit
     SET submissions = 0, window_started_at = pg_catalog.clock_timestamp();
  ASSERT public.admit_companion_redemption(v_pairing_a);
  v_version := public.precheck_companion_redemption(v_pairing_a, v_verifier_a);
  ASSERT v_version IS NOT NULL, 'correct target/verifier prerequisites';
  ASSERT public.precheck_companion_redemption(v_pairing_a, v_wrong) IS NULL;
  ASSERT public.precheck_companion_redemption(v_pairing_b, v_verifier_a) IS NULL;
  ASSERT public.precheck_companion_redemption(v_pairing_a, NULL) IS NULL;
  ASSERT public.precheck_companion_redemption(pg_catalog.repeat('A', 43), v_verifier_a) IS NULL;
  ASSERT NOT public.redeem_companion_access(v_pairing_a, v_wrong, v_version, v_anon_a);
  ASSERT NOT public.redeem_companion_access(v_pairing_b, v_verifier_a, v_version, v_anon_a);
  ASSERT NOT public.redeem_companion_access(v_pairing_a, NULL, v_version, v_anon_a);
  ASSERT NOT public.redeem_companion_access(v_pairing_a, v_verifier_a, v_version, v_permanent);
  ASSERT NOT public.redeem_companion_access(v_pairing_a, v_verifier_a, v_version, pg_catalog.gen_random_uuid());
  ASSERT public.redeem_companion_access(v_pairing_a, v_verifier_a, v_version, v_anon_a);
  ASSERT NOT public.redeem_companion_access(v_pairing_a, v_verifier_a, v_version, v_anon_b);
  ASSERT public.precheck_companion_redemption(v_pairing_a, v_verifier_a) IS NULL;
  ASSERT (SELECT end_user_auth_id = v_anon_a FROM public.profiles WHERE id = v_profile_a);
  ASSERT (SELECT redemption_submissions = 1 FROM public.companion_access_codes WHERE profile_id = v_profile_a);
  ASSERT (SELECT submissions = 1 FROM public.companion_redemption_global_limit);

  v_new_version := public.precheck_companion_redemption(v_pairing_b, v_verifier_b);
  ASSERT NOT public.redeem_companion_access(v_pairing_b, v_verifier_b, v_new_version, v_anon_a), 'UID uniqueness across profiles';
  ASSERT NOT public.release_companion_access(v_anon_b), 'other UID cannot release';
  ASSERT NOT public.release_companion_access(v_permanent);
  SELECT pg_catalog.to_jsonb(access) INTO v_before FROM public.companion_access_codes AS access WHERE profile_id = v_profile_a;
  ASSERT public.release_companion_access(v_anon_a);
  SELECT pg_catalog.to_jsonb(access) INTO v_after FROM public.companion_access_codes AS access WHERE profile_id = v_profile_a;
  ASSERT v_before = v_after, 'release preserves entire access row including budget';
  ASSERT public.redeem_companion_access(v_pairing_a, v_verifier_a, v_version, v_anon_b), 'another identity can claim released profile';
  ASSERT public.release_companion_access(v_anon_b);

  -- Same-PIN reset must invalidate a previously prechecked generation too.
  PERFORM public.set_companion_access_pin(v_profile_a, v_verifier_a);
  ASSERT NOT public.redeem_companion_access(v_pairing_a, v_verifier_a, v_version, v_anon_a);
  v_new_version := public.precheck_companion_redemption(v_pairing_a, v_verifier_a);
  ASSERT v_new_version IS NOT NULL AND v_new_version <> v_version;
  ASSERT (SELECT pairing_id = v_pairing_a AND redemption_submissions = 1 FROM public.companion_access_codes WHERE profile_id = v_profile_a);
  PERFORM public.set_companion_access_pin(v_profile_a, v_wrong);
  ASSERT NOT public.redeem_companion_access(v_pairing_a, v_verifier_a, v_new_version, v_anon_a);
  PERFORM public.revoke_companion_access(v_profile_a);
  ASSERT NOT public.redeem_companion_access(v_pairing_a, v_wrong, v_new_version, v_anon_a);
  PERFORM public.set_companion_access_pin(v_profile_a, v_verifier_a);
  ASSERT (SELECT pairing_id <> v_pairing_a FROM public.companion_access_codes WHERE profile_id = v_profile_a);
  ASSERT NOT public.redeem_companion_access(v_pairing_a, v_verifier_a, v_new_version, v_anon_a);

  -- Target admission is independent of session/Auth identity and stays at 5.
  FOR v_i IN 1..5 LOOP ASSERT public.admit_companion_redemption(v_pairing_b); END LOOP;
  ASSERT NOT public.admit_companion_redemption(v_pairing_b);
  ASSERT (SELECT redemption_submissions = 5 FROM public.companion_access_codes WHERE profile_id = v_profile_b);
  PERFORM public.set_companion_access_pin(v_profile_b, v_verifier_b);
  ASSERT NOT public.admit_companion_redemption(v_pairing_b), 'PIN reset does not reset target budget';
  UPDATE public.companion_access_codes
     SET redemption_window_started_at = pg_catalog.clock_timestamp() - interval '16 minutes'
   WHERE profile_id = v_profile_b;
  ASSERT public.admit_companion_redemption(v_pairing_b), 'database-time target expiry';
  ASSERT (SELECT redemption_submissions = 1 FROM public.companion_access_codes WHERE profile_id = v_profile_b);

  -- Unknown/malformed targets use only the bounded singleton global budget.
  SELECT count(*) INTO v_count FROM public.companion_access_codes;
  UPDATE public.companion_redemption_global_limit
     SET submissions = 0, window_started_at = pg_catalog.clock_timestamp();
  ASSERT public.admit_companion_redemption(NULL);
  FOR v_i IN 2..100 LOOP
    ASSERT public.admit_companion_redemption(pg_catalog.rtrim(pg_catalog.translate(pg_catalog.encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'), '='));
  END LOOP;
  ASSERT NOT public.admit_companion_redemption(v_pairing_b);
  ASSERT NOT public.admit_companion_redemption(NULL);
  ASSERT (SELECT submissions = 100 FROM public.companion_redemption_global_limit);
  ASSERT (SELECT count(*) = 1 FROM public.companion_redemption_global_limit);
  ASSERT (SELECT count(*) = v_count FROM public.companion_access_codes);
  ASSERT (SELECT redemption_submissions = 1 FROM public.companion_access_codes WHERE profile_id = v_profile_b), 'global denial precedes target budget';
  UPDATE public.companion_redemption_global_limit
     SET window_started_at = pg_catalog.clock_timestamp() - interval '16 minutes';
  ASSERT public.admit_companion_redemption(NULL);
  ASSERT (SELECT submissions = 1 FROM public.companion_redemption_global_limit);

  -- Missing global state fails closed, not implicit recreation/admission.
  DELETE FROM public.companion_redemption_global_limit;
  BEGIN
    PERFORM public.admit_companion_redemption(NULL);
    RAISE EXCEPTION 'missing limiter admitted a request';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Redemption admission unavailable.' THEN RAISE; END IF;
  END;

  FOREACH v_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    FOREACH v_privilege IN ARRAY ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] LOOP
      ASSERT NOT pg_catalog.has_table_privilege(v_role, 'public.companion_access_codes', v_privilege);
      ASSERT NOT pg_catalog.has_table_privilege(v_role, 'public.companion_redemption_global_limit', v_privilege);
    END LOOP;
    ASSERT NOT pg_catalog.has_any_column_privilege(v_role, 'public.companion_access_codes', 'SELECT');
    ASSERT NOT pg_catalog.has_any_column_privilege(v_role, 'public.companion_redemption_global_limit', 'SELECT');
  END LOOP;
  ASSERT (SELECT relrowsecurity FROM pg_catalog.pg_class WHERE oid = 'public.companion_access_codes'::regclass);
  ASSERT (SELECT relrowsecurity FROM pg_catalog.pg_class WHERE oid = 'public.companion_redemption_global_limit'::regclass);
  FOREACH v_function IN ARRAY ARRAY[
    'public.admit_companion_redemption(text)',
    'public.precheck_companion_redemption(text,bytea)',
    'public.redeem_companion_access(text,bytea,uuid,uuid)',
    'public.release_companion_access(uuid)',
    'public.set_companion_access_pin(text,bytea)',
    'public.revoke_companion_access(text)'
  ] LOOP
    ASSERT pg_catalog.has_function_privilege('service_role', v_function, 'EXECUTE');
    ASSERT NOT pg_catalog.has_function_privilege('anon', v_function, 'EXECUTE');
    ASSERT NOT pg_catalog.has_function_privilege('authenticated', v_function, 'EXECUTE');
    ASSERT (SELECT prosecdef AND proconfig = ARRAY['search_path=""'] FROM pg_catalog.pg_proc WHERE oid = v_function::regprocedure);
    ASSERT NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_proc AS proc,
        LATERAL pg_catalog.aclexplode(proc.proacl) AS acl
       WHERE proc.oid = v_function::regprocedure AND acl.grantee = 0
    ), 'no PUBLIC function execution';
  END LOOP;
  RAISE NOTICE 'PASS: credentials, mappings, reset/revoke, release, limiter ordering/expiry/bounds/fail-closed, RLS and RPC privileges.';
END;
$tests$;

ROLLBACK;
