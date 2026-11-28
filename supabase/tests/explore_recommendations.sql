-- Run on a disposable database after the Phase 1 and Phase 2 migrations.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;
DO $test$
DECLARE
  caregiver uuid := gen_random_uuid();
  other_caregiver uuid := gen_random_uuid();
  learner uuid := gen_random_uuid();
  profile_a text := gen_random_uuid()::text;
  profile_b text := gen_random_uuid()::text;
  recommendation uuid;
  content jsonb;
BEGIN
  INSERT INTO auth.users(id,email,email_confirmed_at,is_anonymous) VALUES
    (caregiver,'course-sharing-a@example.invalid',now(),false),
    (other_caregiver,'course-sharing-b@example.invalid',now(),false),
    (learner,NULL,NULL,true);
  UPDATE private.caregiver_accounts SET status='approved' WHERE auth_user_id IN (caregiver,other_caregiver);
  INSERT INTO public.profiles(id,caregiver_id,end_user_auth_id,language) VALUES
    (profile_a,caregiver,learner,'English'),
    (profile_b,other_caregiver,NULL,'Burmese');
  content := jsonb_build_object('id','sharing-test','version',1,'topic','google-maps','language','en',
    'aliases',jsonb_build_array('Find a route'),'reviewDue',to_char(current_date+30,'YYYY-MM-DD'),
    'guide',jsonb_build_object('kind','guide','title','Sharing test','question','','notice','',
      'steps',jsonb_build_array(jsonb_build_object('heading','Can you see a result?','instruction','Read the result.',
        'checkpoint',jsonb_build_object('version',1,'noInstruction','Look for the result.', 'completion',true),
        'sourceIds','[]'::jsonb,'action','none','application','other','visualIntent','none','safetyNote',''))));
  INSERT INTO public.explore_lesson_editions(lesson_id,language,version,content,published_by) VALUES
    ('sharing-test','en',1,content,caregiver),
    ('sharing-test-expired','en',1,content || '{"id":"sharing-test-expired","reviewDue":"2020-01-01"}'::jsonb,caregiver),
    ('sharing-test-invalid','en',1,content || '{"id":"sharing-test-invalid","version":2}'::jsonb,caregiver);

  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',caregiver,'is_anonymous',false)::text,true);
  SET LOCAL ROLE authenticated;
  ASSERT public.share_explore_edition(profile_b,'sharing-test','en',1) IS NULL;
  ASSERT public.share_explore_edition(profile_a,'sharing-test-draft','en',1) IS NULL;
  ASSERT public.share_explore_edition(profile_a,'sharing-test-expired','en',1) IS NULL;
  ASSERT public.share_explore_edition(profile_a,'sharing-test-invalid','en',1) IS NULL;
  ASSERT public.share_explore_edition(profile_a,'sharing-test','en',2) IS NULL;
  recommendation := public.share_explore_edition(profile_a,'sharing-test','en',1);
  ASSERT recommendation IS NOT NULL;
  ASSERT recommendation = public.share_explore_edition(profile_a,'sharing-test','en',1);
  ASSERT NOT has_table_privilege('authenticated','public.explore_recommendations','SELECT');
  ASSERT NOT has_table_privilege('authenticated','public.explore_recommendations','INSERT');
  SET LOCAL ROLE postgres;
  ASSERT (SELECT count(*) = 1 FROM public.explore_recommendations WHERE profile_id = profile_a);
  ASSERT (SELECT shared_by = caregiver FROM public.explore_recommendations WHERE id = recommendation);

  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',learner,'is_anonymous',true)::text,true);
  SET LOCAL ROLE authenticated;
  ASSERT public.share_explore_edition(profile_a,'sharing-test','en',1) IS NULL;
  ASSERT NOT public.withdraw_explore_recommendation(profile_a,recommendation);
  SET LOCAL ROLE postgres;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',other_caregiver,'is_anonymous',false)::text,true);
  SET LOCAL ROLE authenticated;
  ASSERT NOT public.withdraw_explore_recommendation(profile_a,recommendation);
  ASSERT NOT public.withdraw_explore_recommendation(profile_b,recommendation);
  ASSERT public.share_explore_edition(profile_b,'sharing-test','en',1) IS NULL;
  SET LOCAL ROLE postgres;
  UPDATE private.caregiver_accounts SET status='suspended' WHERE auth_user_id=caregiver;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',caregiver,'is_anonymous',false)::text,true);
  SET LOCAL ROLE authenticated;
  ASSERT public.share_explore_edition(profile_a,'sharing-test','en',1) IS NULL;
  ASSERT NOT public.withdraw_explore_recommendation(profile_a,recommendation);
  SET LOCAL ROLE postgres;
  UPDATE private.caregiver_accounts SET status='approved' WHERE auth_user_id=caregiver;
  SET LOCAL ROLE authenticated;
  ASSERT public.withdraw_explore_recommendation(profile_a,recommendation);
  ASSERT NOT public.withdraw_explore_recommendation(profile_a,recommendation);
  SET LOCAL ROLE postgres;
  ASSERT NOT EXISTS (SELECT 1 FROM public.explore_recommendations WHERE id = recommendation);
  ASSERT EXISTS (SELECT 1 FROM public.explore_lesson_editions WHERE lesson_id = 'sharing-test' AND version = 1);
END;
$test$;
ROLLBACK;
