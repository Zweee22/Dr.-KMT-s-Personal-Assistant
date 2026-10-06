-- Administrative connection only. Synthetic Auth rows never become sessions.
-- All fixtures and the insert-failure trigger are removed by ROLLBACK.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;
SET LOCAL lock_timeout = '5s';

CREATE FUNCTION pg_temp.reject_companion_test_assistant()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $trigger$
BEGIN
  IF NEW.user_id LIKE '__message_persistence_test_%'
     AND NEW.role = 'assistant' AND NEW.content = '__reject_test_assistant__' THEN
    RAISE EXCEPTION 'Synthetic insert failure.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$trigger$;
CREATE TRIGGER companion_test_assistant_failure
  BEFORE INSERT ON public.messages FOR EACH ROW
  EXECUTE FUNCTION pg_temp.reject_companion_test_assistant();

DO $tests$
DECLARE
  v_a text := '__message_persistence_test_' || pg_catalog.gen_random_uuid()::text;
  v_b text := '__message_persistence_test_' || pg_catalog.gen_random_uuid()::text;
  v_anon uuid := pg_catalog.gen_random_uuid();
  v_unmapped uuid := pg_catalog.gen_random_uuid();
  v_other uuid := pg_catalog.gen_random_uuid();
  v_caregiver uuid := pg_catalog.gen_random_uuid();
  v_before bigint;
  v_table text;
  v_role text;
BEGIN
  INSERT INTO auth.users (id, aud, role, is_anonymous)
    VALUES (v_anon, 'authenticated', 'authenticated', true),
           (v_unmapped, 'authenticated', 'authenticated', true),
           (v_other, 'authenticated', 'authenticated', true),
           (v_caregiver, 'authenticated', 'authenticated', false);
  INSERT INTO public.profiles (id, caregiver_id, end_user_auth_id)
    VALUES (v_a, v_caregiver, v_anon), (v_b, v_caregiver, v_other);

  PERFORM pg_catalog.set_config('role', 'service_role', true);
  ASSERT public.persist_companion_end_user_exchange(v_anon, v_a, 'Question', 'Answer');
  PERFORM pg_catalog.set_config('role', 'postgres', true);
  ASSERT (SELECT pg_catalog.count(*) = 2 FROM public.messages WHERE user_id = v_a);
  ASSERT (SELECT pg_catalog.count(DISTINCT created_at) = 1 FROM public.messages WHERE user_id = v_a);
  ASSERT (SELECT pg_catalog.array_agg(role ORDER BY created_at DESC, role ASC) = ARRAY['assistant', 'user'] FROM public.messages WHERE user_id = v_a);

  SELECT pg_catalog.count(*) INTO v_before FROM public.messages WHERE user_id IN (v_a, v_b);
  ASSERT NOT public.persist_companion_end_user_exchange(v_unmapped, v_a, 'Question', 'Answer');
  ASSERT NOT public.persist_companion_end_user_exchange(v_other, v_a, 'Question', 'Answer');
  ASSERT NOT public.persist_companion_end_user_exchange(v_anon, v_b, 'Question', 'Answer');
  ASSERT NOT public.persist_companion_end_user_exchange(NULL, v_a, 'Question', 'Answer');
  ASSERT NOT public.persist_companion_end_user_exchange(v_anon, v_a, NULL, 'Answer');
  ASSERT NOT public.persist_companion_end_user_exchange(v_anon, v_a, 'Question', ' ');

  -- Even a synthetic mapping to a permanent identity must not authorize it.
  UPDATE public.profiles SET end_user_auth_id = v_caregiver WHERE id = v_a;
  ASSERT NOT public.persist_companion_end_user_exchange(v_caregiver, v_a, 'Question', 'Answer');
  UPDATE public.profiles SET end_user_auth_id = v_anon WHERE id = v_a;
  UPDATE auth.users SET deleted_at = pg_catalog.now() WHERE id = v_anon;
  ASSERT NOT public.persist_companion_end_user_exchange(v_anon, v_a, 'Question', 'Answer');
  UPDATE auth.users SET deleted_at = NULL WHERE id = v_anon;
  ASSERT (SELECT pg_catalog.count(*) = v_before FROM public.messages WHERE user_id IN (v_a, v_b));

  BEGIN
    PERFORM public.persist_companion_end_user_exchange(v_anon, v_a, 'First half', '__reject_test_assistant__');
    RAISE EXCEPTION 'Expected insert rejection.';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  ASSERT (SELECT pg_catalog.count(*) = v_before FROM public.messages WHERE user_id IN (v_a, v_b)), 'neither half survives second-row failure';

  ASSERT public.release_companion_access(v_anon);
  ASSERT NOT public.persist_companion_end_user_exchange(v_anon, v_a, 'Question', 'Answer');
  UPDATE public.profiles SET end_user_auth_id = v_anon WHERE id = v_a;
  PERFORM public.revoke_companion_access(v_a);
  ASSERT NOT public.persist_companion_end_user_exchange(v_anon, v_a, 'Question', 'Answer');
  ASSERT (SELECT pg_catalog.count(*) = v_before FROM public.messages WHERE user_id IN (v_a, v_b));
  UPDATE public.profiles SET end_user_auth_id = v_anon WHERE id = v_a;

  -- Exercise unchanged caregiver inserts through the real browser role/RLS.
  PERFORM pg_catalog.set_config('request.jwt.claims', pg_catalog.json_build_object('sub', v_caregiver, 'is_anonymous', false)::text, true);
  PERFORM pg_catalog.set_config('role', 'authenticated', true);
  INSERT INTO public.messages (user_id, role, content)
    VALUES (v_a, 'user', 'Caregiver question'), (v_a, 'assistant', 'Caregiver answer');
  ASSERT (SELECT pg_catalog.count(*) = 4 FROM public.messages WHERE user_id = v_a);
  PERFORM pg_catalog.set_config('role', 'postgres', true);

  -- Anonymous history remains mapped-only; direct message INSERT stays denied.
  PERFORM pg_catalog.set_config('request.jwt.claims', pg_catalog.json_build_object('sub', v_anon, 'is_anonymous', true)::text, true);
  PERFORM pg_catalog.set_config('role', 'authenticated', true);
  ASSERT (SELECT pg_catalog.count(*) = 4 FROM public.messages WHERE user_id = v_a);
  ASSERT (SELECT pg_catalog.count(*) = 0 FROM public.messages WHERE user_id = v_b);
  BEGIN
    INSERT INTO public.messages (user_id, role, content) VALUES (v_a, 'assistant', 'Untrusted insert');
    RAISE EXCEPTION 'Expected browser insert rejection.';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.persist_companion_end_user_exchange(v_anon, v_a, 'Question', 'Answer');
    RAISE EXCEPTION 'Expected browser RPC rejection.';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM pg_catalog.set_config('role', 'postgres', true);
  PERFORM pg_catalog.set_config('role', 'anon', true);
  BEGIN
    PERFORM public.persist_companion_end_user_exchange(v_anon, v_a, 'Question', 'Answer');
    RAISE EXCEPTION 'Expected unsigned RPC rejection.';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM pg_catalog.set_config('role', 'postgres', true);

  FOREACH v_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    ASSERT NOT pg_catalog.has_function_privilege(v_role, 'public.persist_companion_end_user_exchange(uuid,text,text,text)', 'EXECUTE');
    FOREACH v_table IN ARRAY ARRAY['profiles', 'health_info', 'healthcare_contacts', 'emergency_contacts', 'home_services', 'memories', 'messages', 'reference_photos'] LOOP
      ASSERT NOT pg_catalog.has_table_privilege(v_role, 'public.' || v_table, 'TRUNCATE');
    END LOOP;
  END LOOP;
END;
$tests$;
ROLLBACK;
