-- Disposable database only. Requires the existing synthetic approved administrator.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;
DO $test$
DECLARE
  admin uuid := '5d324683-522f-46ee-904e-47348d41e7ac';
  caregiver uuid := gen_random_uuid();
  content jsonb;
BEGIN
  INSERT INTO auth.users(id,email,email_confirmed_at,is_anonymous)
    VALUES (caregiver,'public-approval-test@example.invalid',now(),false);
  UPDATE private.caregiver_accounts SET status='approved' WHERE auth_user_id=caregiver;
  content := jsonb_build_object('id','public-test-course','version',1,'topic','google-maps','language','en',
    'aliases',jsonb_build_array('Public test directions'),'reviewDue',to_char(current_date+30,'YYYY-MM-DD'),
    'guide',jsonb_build_object('kind','guide','title','Public test','question','','notice','',
      'steps',jsonb_build_array(jsonb_build_object('heading','See the result?','instruction','Read the result.',
        'checkpoint',jsonb_build_object('version',1,'noInstruction','Look for the result.', 'completion',true),
        'sourceIds','[]'::jsonb,'action','none','application','other','visualIntent','none','safetyNote',''))));
  INSERT INTO public.explore_lesson_editions(lesson_id,language,version,content,published_by) VALUES
    ('public-test-course','en',1,content,admin),
    ('public-test-course','en',2,content || '{"version":2}'::jsonb,admin),
    ('public-expired','en',1,content || '{"id":"public-expired","reviewDue":"2020-01-01"}'::jsonb,admin),
    ('public-invalid','en',1,content || '{"id":"public-invalid","version":2}'::jsonb,admin);
  ASSERT (SELECT count(*)=0 FROM public.explore_public_editions WHERE lesson_id LIKE 'public-%');

  SET LOCAL ROLE anon;
  ASSERT NOT has_column_privilege('anon','public.explore_public_editions','version','SELECT');
  ASSERT NOT has_column_privilege('anon','public.explore_lesson_editions','content','SELECT');
  ASSERT NOT has_function_privilege('anon','public.set_explore_public_edition(text,text,integer,boolean,boolean)','EXECUTE');
  ASSERT NOT has_table_privilege('anon','public.explore_recommendations','SELECT');
  SET LOCAL ROLE postgres;

  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',caregiver,'is_anonymous',false)::text,true);
  SET LOCAL ROLE authenticated;
  ASSERT NOT public.set_explore_public_edition('public-test-course','en',1,true,true);
  ASSERT NOT has_column_privilege('authenticated','public.explore_public_editions','version','SELECT');
  SET LOCAL ROLE postgres;

  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',admin,'is_anonymous',false)::text,true);
  SET LOCAL ROLE authenticated;
  ASSERT NOT public.set_explore_public_edition('public-test-course','en',1,true,false);
  ASSERT NOT public.set_explore_public_edition('public-expired','en',1,true,true);
  ASSERT NOT public.set_explore_public_edition('public-invalid','en',1,true,true);
  ASSERT NOT public.set_explore_public_edition('missing-draft','en',1,true,true);
  ASSERT public.set_explore_public_edition('public-test-course','en',1,true,true);
  SET LOCAL ROLE service_role;
  ASSERT (SELECT version=1 FROM public.explore_public_editions WHERE lesson_id='public-test-course');
  ASSERT NOT has_table_privilege('service_role','public.explore_public_editions','INSERT');
  SET LOCAL ROLE authenticated;
  ASSERT public.set_explore_public_edition('public-test-course','en',2,true,true);
  ASSERT NOT public.set_explore_public_edition('public-test-course','en',1,true,true);
  ASSERT NOT public.set_explore_public_edition('public-test-course','en',1,false,false);
  ASSERT public.set_explore_public_edition('public-test-course','en',2,false,false);
  SET LOCAL ROLE service_role;
  ASSERT (SELECT version=2 AND withdrawn_at IS NOT NULL FROM public.explore_public_editions WHERE lesson_id='public-test-course');
  ASSERT (SELECT count(lesson_id)=2 FROM public.explore_lesson_editions WHERE lesson_id='public-test-course');
  SET LOCAL ROLE postgres;
END;
$test$;
ROLLBACK;
