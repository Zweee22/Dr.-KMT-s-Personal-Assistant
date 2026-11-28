-- Disposable database only. Apply the approval migration and preceding prerequisites first.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;
DO $test$
DECLARE
  administrator uuid := '5d324683-522f-46ee-904e-47348d41e7ac';
  caregiver uuid := gen_random_uuid();
  learner_a uuid := gen_random_uuid();
  learner_b uuid := gen_random_uuid();
  profile_a text := gen_random_uuid()::text;
  profile_b text := gen_random_uuid()::text;
  legacy_id uuid := gen_random_uuid();
  saved_id uuid := gen_random_uuid();
  other_id uuid := gen_random_uuid();
  valid_key text := gen_random_uuid()::text || '.webp';
  expired_key text := gen_random_uuid()::text || '.webp';
  content jsonb;
  payload jsonb;
  rev integer;
BEGIN
  INSERT INTO auth.users(id,aud,role,email,email_confirmed_at,is_anonymous)
  VALUES (caregiver,'authenticated','authenticated','approved-boundary-test@example.invalid',now(),false),
         (learner_a,'authenticated','authenticated',NULL,NULL,true),
         (learner_b,'authenticated','authenticated',NULL,NULL,true);
  UPDATE private.caregiver_accounts SET status = 'approved' WHERE auth_user_id = caregiver;
  INSERT INTO public.profiles(id,caregiver_id,end_user_auth_id)
  VALUES (profile_a,caregiver,learner_a), (profile_b,administrator,learner_b);

  INSERT INTO storage.objects(bucket_id,name) VALUES ('explore-lesson-media',valid_key), ('explore-lesson-media',expired_key);
  content := jsonb_build_object('id','approval-test-course','topic','google-maps','language','en',
    'aliases',jsonb_build_array('Test directions'), 'reviewDue',to_char(current_date+30,'YYYY-MM-DD'),
    'guide',jsonb_build_object('kind','guide','title','Approval test','question','','notice','',
      'steps',jsonb_build_array(jsonb_build_object(
        'heading','Can you see the result?','instruction','Read the result.','safetyNote','',
        'checkpoint',jsonb_build_object('version',1,'noInstruction','Read the question again.','completion',true),
        'sourceIds','[]'::jsonb,'action','none','application','other','visualIntent','none',
        'media',jsonb_build_object('key',valid_key,'width',40,'height',40,'alt','Test image','attribution','Test','reviewed',true)))));

  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',administrator,'role','authenticated','is_anonymous',false)::text,true);
  SET LOCAL ROLE authenticated;
  ASSERT public.is_explore_admin();
  INSERT INTO public.explore_lesson_drafts(lesson_id,language,content)
    VALUES('approval-test-course','en',content) RETURNING revision INTO rev;
  ASSERT public.publish_explore_lesson('approval-test-course','en',rev) = 1;
  ASSERT (SELECT count(title) = 1 FROM public.explore_lesson_editions WHERE lesson_id = 'approval-test-course');
  ASSERT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id='explore-lesson-media' AND name=valid_key);
  SET LOCAL ROLE postgres;

  -- Owner fixtures represent expired/invalid historical rows, independent of publish-time guards.
  INSERT INTO public.explore_lesson_editions(lesson_id,language,version,content,published_by)
  VALUES ('approval-test-expired','en',1,
    content || jsonb_build_object('id','approval-test-expired','reviewDue','2020-01-01','guide',
      jsonb_set(content->'guide','{steps,0,media,key}',to_jsonb(expired_key))),administrator),
    ('approval-test-invalid','en',1,'{"id":"approval-test-invalid","language":"en"}',administrator);

  payload := jsonb_build_object('version',1,'language','en','id',legacy_id,'guide',content->'guide');
  INSERT INTO public.explore_saved_guides(id,profile_id,title,language,guide)
    VALUES (legacy_id,profile_a,'Legacy','en',payload);
  INSERT INTO public.explore_saved_guides(id,profile_id,title,language,guide)
    SELECT i,profile_a,'Legacy','en',jsonb_set(payload,'{id}',to_jsonb(i))
    FROM (SELECT gen_random_uuid() AS i FROM generate_series(1,29)) AS ids;
  payload := jsonb_set(payload,'{id}',to_jsonb(saved_id)) ||
    jsonb_build_object('curated',jsonb_build_object('id','approval-test-course','version',1,'startingPoint','beginning'));

  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',learner_a,'role','authenticated','is_anonymous',true)::text,true);
  SET LOCAL ROLE authenticated;
  ASSERT (SELECT count(lesson_id) = 0 FROM public.explore_lesson_editions WHERE lesson_id LIKE 'approval-test-%');
  ASSERT NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id='explore-lesson-media' AND name IN (valid_key,expired_key));
  BEGIN
    PERFORM guide FROM public.explore_saved_guides WHERE id = legacy_id;
    RAISE EXCEPTION 'Learner could read the saved guides table';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    DELETE FROM public.explore_saved_guides WHERE id = legacy_id;
    RAISE EXCEPTION 'Learner could delete the saved guides table';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM * FROM public.read_explore_guides(profile_a,learner_a,legacy_id);
    RAISE EXCEPTION 'Learner could invoke the server-only read RPC';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  ASSERT NOT has_function_privilege('authenticated','public.read_explore_guides(text,uuid,uuid)','EXECUTE');
  ASSERT NOT has_function_privilege('authenticated','public.remove_explore_guide(text,uuid,uuid)','EXECUTE');
  ASSERT NOT has_function_privilege('authenticated','public.save_explore_guide(text,uuid,jsonb)','EXECUTE');
  SET LOCAL ROLE postgres;

  SET LOCAL ROLE anon;
  ASSERT NOT has_column_privilege('anon','public.explore_lesson_editions','content','SELECT');
  ASSERT NOT has_column_privilege('anon','public.explore_saved_guides','guide','SELECT');
  ASSERT NOT has_function_privilege('anon','public.read_explore_guides(text,uuid,uuid)','EXECUTE');
  SET LOCAL ROLE postgres;

  SET LOCAL ROLE service_role;
  ASSERT (SELECT count(lesson_id) = 3 FROM public.explore_lesson_editions WHERE lesson_id LIKE 'approval-test-%');
  ASSERT (SELECT count(*) = 0 FROM public.read_explore_guides(profile_a,learner_a));
  BEGIN
    PERFORM public.save_explore_guide(profile_a,learner_a,payload - 'curated');
    RAISE EXCEPTION 'Unapproved snapshot was accepted by save RPC';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Invalid guide' THEN RAISE; END IF;
  END;
  ASSERT public.save_explore_guide(profile_a,learner_b,payload) = 'access';
  ASSERT public.save_explore_guide(profile_a,learner_a,payload) = 'saved';
  ASSERT public.save_explore_guide(profile_a,learner_a,payload) = 'saved';
  ASSERT public.save_explore_guide(profile_b,learner_b,payload) = 'access';
  ASSERT public.save_explore_guide(profile_b,learner_b,jsonb_set(payload,'{id}',to_jsonb(other_id))) = 'saved';
  ASSERT (SELECT count(*) = 1 FROM public.read_explore_guides(profile_a,learner_a));
  ASSERT (SELECT count(*) = 1 FROM public.read_explore_guides(profile_a,learner_a,saved_id));
  ASSERT NOT EXISTS (SELECT 1 FROM public.read_explore_guides(profile_a,learner_b,saved_id));
  ASSERT NOT EXISTS (SELECT 1 FROM public.read_explore_guides(profile_a,learner_a,legacy_id));
  ASSERT NOT EXISTS (SELECT 1 FROM public.read_explore_guides(profile_a,learner_a,other_id));
  ASSERT NOT public.remove_explore_guide(profile_a,learner_b,saved_id);
  ASSERT public.remove_explore_guide(profile_a,learner_a,other_id);
  ASSERT public.remove_explore_guide(profile_a,learner_a,legacy_id);
  ASSERT EXISTS (SELECT 1 FROM public.read_explore_guides(profile_b,learner_b,other_id));
  FOR i IN 2..30 LOOP
    ASSERT public.save_explore_guide(profile_a,learner_a,jsonb_set(payload,'{id}',to_jsonb(gen_random_uuid()))) = 'saved';
  END LOOP;
  ASSERT public.save_explore_guide(profile_a,learner_a,jsonb_set(payload,'{id}',to_jsonb(gen_random_uuid()))) = 'limit';
  ASSERT (SELECT count(*) = 30 FROM public.read_explore_guides(profile_a,learner_a));
  ASSERT public.remove_explore_guide(profile_a,learner_a,saved_id);
  ASSERT NOT EXISTS (SELECT 1 FROM public.read_explore_guides(profile_a,learner_a,saved_id));
  SET LOCAL ROLE postgres;
  ASSERT (SELECT count(*) = 30 FROM public.explore_saved_guides WHERE profile_id=profile_a AND NOT (guide ? 'curated'));

  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',caregiver,'role','authenticated','is_anonymous',false)::text,true);
  SET LOCAL ROLE authenticated;
  ASSERT public.is_approved_caregiver();
  ASSERT EXISTS (SELECT 1 FROM public.profiles WHERE id = profile_a);
  ASSERT NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = profile_b);
  ASSERT NOT EXISTS (SELECT 1 FROM public.explore_lesson_editions WHERE lesson_id = 'approval-test-course');
  ASSERT NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id='explore-lesson-media' AND name=valid_key);
  SET LOCAL ROLE postgres;

  -- Ending the pairing immediately withdraws scoped reads and mutations.
  UPDATE public.profiles SET end_user_auth_id=NULL WHERE id=profile_a;
  SET LOCAL ROLE service_role;
  ASSERT NOT EXISTS (SELECT 1 FROM public.read_explore_guides(profile_a,learner_a));
  ASSERT NOT public.remove_explore_guide(profile_a,learner_a,saved_id);
  ASSERT public.save_explore_guide(profile_a,learner_a,payload)='access';
END;
$test$;
ROLLBACK;
