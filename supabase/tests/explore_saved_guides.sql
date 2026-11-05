-- Disposable compatible Supabase database ONLY; run as postgres after migrations.
-- All fixture changes roll back. Never run against the live project.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;
DO $test$
DECLARE
  caregiver uuid := gen_random_uuid(); learner uuid := gen_random_uuid(); stranger uuid := gen_random_uuid();
  profile text := gen_random_uuid()::text; guide_id uuid := gen_random_uuid(); payload jsonb; i integer;
BEGIN
  INSERT INTO auth.users(id,aud,role,email,email_confirmed_at,is_anonymous)
  VALUES(caregiver,'authenticated','authenticated','saved-guide-test@example.invalid',now(),false),
        (learner,'authenticated','authenticated',NULL,NULL,true),
        (stranger,'authenticated','authenticated',NULL,NULL,true);
  INSERT INTO private.approved_caregivers(email,auth_user_id) VALUES('saved-guide-test@example.invalid',caregiver);
  INSERT INTO public.profiles(id,caregiver_id,end_user_auth_id) VALUES(profile,caregiver,learner);
  payload := jsonb_build_object('version',1,'id',guide_id,'language','my','guide',jsonb_build_object('kind','guide','title','Test'));
  ASSERT public.save_explore_guide(profile,stranger,payload) = 'access';
  ASSERT public.save_explore_guide(profile,learner,payload) = 'saved';
  ASSERT public.save_explore_guide(profile,learner,payload) = 'saved';
  FOR i IN 2..30 LOOP
    payload := jsonb_set(payload,'{id}',to_jsonb(gen_random_uuid()));
    ASSERT public.save_explore_guide(profile,learner,payload) = 'saved';
  END LOOP;
  payload := jsonb_set(payload,'{id}',to_jsonb(gen_random_uuid()));
  ASSERT public.save_explore_guide(profile,learner,payload) = 'limit';
  BEGIN
    PERFORM public.save_explore_guide(profile,learner,payload || jsonb_build_object('padding',repeat('x',262145)));
    RAISE EXCEPTION 'Oversized snapshot accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Invalid guide' THEN RAISE; END IF;
  END;
  ASSERT NOT has_table_privilege('authenticated','public.explore_saved_guides','INSERT');
  ASSERT NOT has_table_privilege('authenticated','public.explore_saved_guides','UPDATE');
  ASSERT NOT has_function_privilege('authenticated','public.save_explore_guide(text,uuid,jsonb)','EXECUTE');
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',learner,'role','authenticated','is_anonymous',true)::text,true);
  PERFORM set_config('role','authenticated',true);
  ASSERT (SELECT count(*) = 30 FROM public.explore_saved_guides);
  PERFORM set_config('role','postgres',true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',stranger,'role','authenticated','is_anonymous',true)::text,true);
  PERFORM set_config('role','authenticated',true);
  ASSERT (SELECT count(*) = 0 FROM public.explore_saved_guides);
  DELETE FROM public.explore_saved_guides;
  PERFORM set_config('role','postgres',true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',caregiver,'role','authenticated','is_anonymous',false)::text,true);
  PERFORM set_config('role','authenticated',true);
  ASSERT (SELECT count(*) = 0 FROM public.explore_saved_guides);
  PERFORM set_config('role','postgres',true);
  -- Logout/re-pair keeps saves, and transfers access only to the new mapped identity.
  UPDATE public.profiles SET end_user_auth_id = NULL WHERE id = profile;
  ASSERT (SELECT count(*) = 30 FROM public.explore_saved_guides WHERE profile_id = profile);
  UPDATE public.profiles SET end_user_auth_id = stranger WHERE id = profile;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',stranger,'role','authenticated','is_anonymous',true)::text,true);
  PERFORM set_config('role','authenticated',true);
  ASSERT (SELECT count(*) = 30 FROM public.explore_saved_guides);
  DELETE FROM public.explore_saved_guides WHERE id = guide_id;
  ASSERT (SELECT count(*) = 29 FROM public.explore_saved_guides);
  PERFORM set_config('role','postgres',true);
  ASSERT NOT EXISTS (SELECT 1 FROM private.companion_daily_ai_usage WHERE profile_id = profile);
  DELETE FROM public.profiles WHERE id = profile;
  ASSERT NOT EXISTS (SELECT 1 FROM public.explore_saved_guides WHERE profile_id = profile);
END;
$test$;
ROLLBACK;
