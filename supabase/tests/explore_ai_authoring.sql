BEGIN;
SET LOCAL plpgsql.check_asserts = on;
DO $test$
<<explore_ai_authoring>>
DECLARE
 owner_id uuid:=gen_random_uuid();
 other_id uuid:=gen_random_uuid();
 learner_id uuid:=gen_random_uuid();
 request_id uuid:=gen_random_uuid();
 abandoned uuid:=gen_random_uuid();
 next_id uuid:=gen_random_uuid();
 draft_id text:='draft-' || gen_random_uuid();
 fingerprint text:=repeat('a',64);
 content jsonb;
BEGIN
 INSERT INTO auth.users(id,email,email_confirmed_at,is_anonymous) VALUES
  (owner_id,'author-owner@example.invalid',now(),false),
  (other_id,'author-other@example.invalid',now(),false),(learner_id,NULL,NULL,true);
 UPDATE private.caregiver_accounts SET status='approved' WHERE auth_user_id IN (owner_id,other_id);
 content:=jsonb_build_object('id',draft_id,'topic','google-maps','language','en','reviewDue','2099-01-01','aliases','["Test directions"]'::jsonb,
  'guide',jsonb_build_object('kind','guide','title','Practice directions','notice','','question','','steps',
    jsonb_build_array(jsonb_build_object('heading','See the map?','instruction','Read the map.','sourceIds','[]'::jsonb,
      'action','none','application','other','visualIntent','none','safetyNote','','checkpoint',
      jsonb_build_object('version',1,'noInstruction','Look again.','completion',true)))));
 SET LOCAL ROLE service_role;
 ASSERT public.admit_explore_authoring(learner_id,request_id,'generate',fingerprint,8,100)->>'state'='access';
 ASSERT public.admit_explore_authoring(owner_id,request_id,'generate',fingerprint,8,100)->>'state'='admitted';
 ASSERT public.admit_explore_authoring(owner_id,request_id,'generate',fingerprint,8,100)->>'state'='inflight';
 ASSERT public.admit_explore_authoring(owner_id,request_id,'generate',repeat('b',64),8,100)->>'state'='conflict';
 ASSERT public.admit_explore_authoring(owner_id,next_id,'suggest',fingerprint,8,100)->>'state'='busy';
 ASSERT NOT public.finish_explore_authoring(other_id,request_id,'done',content);
 ASSERT NOT public.finish_explore_authoring(owner_id,request_id,'done',content #- '{guide,steps}');
 ASSERT public.finish_explore_authoring(owner_id,request_id,'done',content);
 ASSERT NOT public.finish_explore_authoring(owner_id,request_id,'done',content);
 ASSERT public.admit_explore_authoring(owner_id,request_id,'generate',fingerprint,1,1)->>'draftId'=draft_id;
 ASSERT public.explore_draft_started_with_ai(owner_id,draft_id);
 ASSERT NOT public.explore_draft_started_with_ai(other_id,draft_id);
 ASSERT public.admit_explore_authoring(owner_id,next_id,'suggest',fingerprint,1,100)->>'state'='limit';
 ASSERT public.admit_explore_authoring(other_id,next_id,'suggest',fingerprint,8,1)->>'state'='limit';
 ASSERT public.admit_explore_authoring(owner_id,abandoned,'suggest',fingerprint,8,100)->>'state'='admitted';
 SET LOCAL ROLE postgres;
 UPDATE private.explore_authoring_requests SET started_at=clock_timestamp()-interval '151 seconds' WHERE explore_authoring_requests.request_id=abandoned;
 SET LOCAL ROLE service_role;
 ASSERT NOT public.finish_explore_authoring(owner_id,abandoned,'done');
 ASSERT public.admit_explore_authoring(owner_id,abandoned,'suggest',fingerprint,8,100)->>'state'='failed';
 ASSERT public.admit_explore_authoring(owner_id,next_id,'suggest',fingerprint,8,100)->>'state'='admitted';
 ASSERT NOT public.finish_explore_authoring(owner_id,next_id,'done',content);
 ASSERT public.finish_explore_authoring(owner_id,next_id,'failed');
 SET LOCAL ROLE authenticated;
 ASSERT NOT has_function_privilege('authenticated','public.admit_explore_authoring(uuid,uuid,text,text,integer,integer)','EXECUTE');
 ASSERT NOT has_function_privilege('authenticated','public.finish_explore_authoring(uuid,uuid,text,jsonb)','EXECUTE');
 SET LOCAL ROLE postgres;
 ASSERT NOT has_table_privilege('service_role','private.explore_authoring_requests','SELECT');
 ASSERT (SELECT count(*)=1 FROM public.explore_caregiver_drafts d WHERE d.id=draft_id AND d.owner_id=explore_ai_authoring.owner_id);
 ASSERT NOT EXISTS(SELECT FROM public.explore_private_editions WHERE course_id=draft_id);
 ASSERT NOT EXISTS(SELECT FROM public.explore_public_editions WHERE lesson_id=draft_id);
 UPDATE private.caregiver_accounts SET status='suspended' WHERE auth_user_id=owner_id;
 SET LOCAL ROLE service_role;
 ASSERT public.admit_explore_authoring(owner_id,gen_random_uuid(),'generate',fingerprint,8,100)->>'state'='access';
END;
$test$;
ROLLBACK;
