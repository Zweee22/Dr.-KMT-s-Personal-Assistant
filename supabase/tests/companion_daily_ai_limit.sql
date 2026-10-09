-- Disposable compatible Supabase database ONLY; run as postgres.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;
DO $test$
DECLARE
  caregiver uuid := pg_catalog.gen_random_uuid();
  companion uuid := pg_catalog.gen_random_uuid();
  stranger uuid := pg_catalog.gen_random_uuid();
  v_profile_id text := pg_catalog.gen_random_uuid()::text;
  i integer;
BEGIN
  INSERT INTO auth.users(id,aud,role,email,email_confirmed_at,is_anonymous)
  VALUES (caregiver,'authenticated','authenticated','usage@example.invalid',now(),false),
         (companion,'authenticated','authenticated',NULL,NULL,true),
         (stranger,'authenticated','authenticated',NULL,NULL,true);
  INSERT INTO private.approved_caregivers(email,auth_user_id) VALUES ('usage@example.invalid',caregiver);
  INSERT INTO public.profiles(id,caregiver_id,end_user_auth_id) VALUES(v_profile_id,caregiver,companion);
  PERFORM pg_catalog.set_config('role','service_role',true);
  BEGIN
    PERFORM public.admit_companion_ai_message(v_profile_id,stranger);
    RAISE EXCEPTION 'Unauthorized admission allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  FOR i IN 1..50 LOOP
    ASSERT public.admit_companion_ai_message(v_profile_id,CASE WHEN i % 2 = 0 THEN caregiver ELSE companion END);
  END LOOP;
  ASSERT NOT public.admit_companion_ai_message(v_profile_id,caregiver);
  ASSERT NOT public.admit_companion_ai_message(v_profile_id,companion);
  PERFORM pg_catalog.set_config('role','postgres',true);
  ASSERT (SELECT submissions = 50 FROM private.companion_daily_ai_usage WHERE profile_id = v_profile_id);
  -- Simulate a previous UTC day without modifying unrelated rows.
  UPDATE private.companion_daily_ai_usage SET usage_day = usage_day - 1 WHERE profile_id = v_profile_id;
  PERFORM pg_catalog.set_config('role','service_role',true);
  ASSERT public.admit_companion_ai_message(v_profile_id,companion);
  PERFORM pg_catalog.set_config('role','postgres',true);
  ASSERT (SELECT submissions = 1 FROM private.companion_daily_ai_usage WHERE profile_id = v_profile_id);
  ASSERT NOT pg_catalog.has_function_privilege('authenticated','public.admit_companion_ai_message(text,uuid)','EXECUTE');
  ASSERT NOT pg_catalog.has_function_privilege('anon','public.admit_companion_ai_message(text,uuid)','EXECUTE');
END;
$test$;
ROLLBACK;
