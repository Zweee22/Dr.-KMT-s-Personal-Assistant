BEGIN;
SET LOCAL plpgsql.check_asserts = on;
CREATE POLICY fixture_open_storage ON storage.objects FOR ALL TO anon,authenticated USING (true) WITH CHECK (true);
GRANT INSERT ON storage.objects TO anon,authenticated;
DO $test$
DECLARE
 owner_id uuid := gen_random_uuid();
 other_id uuid := gen_random_uuid();
 learner_id uuid := gen_random_uuid();
 course text := 'draft-' || gen_random_uuid();
 asset text := gen_random_uuid() || '.webp';
 edition_one uuid := gen_random_uuid();
 edition_two uuid := gen_random_uuid();
 grant_one uuid;
 grant_two uuid;
 lesson jsonb;
 snapshot jsonb;
 ordinary jsonb;
BEGIN
 INSERT INTO auth.users(id,email,email_confirmed_at,is_anonymous) VALUES
  (owner_id,'private-owner@example.invalid',now(),false),
  (other_id,'private-other@example.invalid',now(),false),
  (learner_id,NULL,NULL,true);
 UPDATE private.caregiver_accounts SET status='approved' WHERE auth_user_id IN (owner_id,other_id);
 INSERT INTO public.profiles(id,caregiver_id,end_user_auth_id,language) VALUES
  ('private-learner',owner_id,learner_id,'en'),('private-other',other_id,NULL,'en');
 lesson := jsonb_build_object('id',course,'topic','google-maps','language','en','reviewDue','2099-01-01','aliases','["Test directions"]'::jsonb,
  'guide',jsonb_build_object('kind','guide','title','Private directions','notice','','question','','steps',
    jsonb_build_array(jsonb_build_object('heading','See the map?','instruction','Read the map.','sourceIds','[]'::jsonb,
      'action','none','application','other','visualIntent','none','safetyNote','','checkpoint',
      jsonb_build_object('version',1,'noInstruction','Look again.','completion',true),'media',
      jsonb_build_object('key',asset,'width',1,'height',1,'alt','Map','attribution','Owner artwork','reviewed',true)))));
 SET LOCAL ROLE service_role;
 ASSERT public.write_explore_caregiver_draft(owner_id,course,0,lesson)=1;
 ASSERT public.manage_explore_private_edition(other_id,'stage',course,edition_one,1,lesson) IS NULL;
 ASSERT public.manage_explore_private_edition(owner_id,'stage',course,edition_one,2,lesson) IS NULL;
 ASSERT public.manage_explore_private_edition(owner_id,'stage',course,edition_one,1,lesson)=edition_one;
 ASSERT public.manage_explore_private_edition(owner_id,'share',course,edition_one,p_profile=>'private-learner') IS NULL;
 ASSERT public.manage_explore_private_edition(owner_id,'activate',course,edition_one) IS NULL;
 SET LOCAL ROLE postgres;
 INSERT INTO storage.objects(bucket_id,name) VALUES ('explore-private-edition-media',edition_one::text || '/' || asset);
 SET LOCAL ROLE service_role;
 ASSERT public.manage_explore_private_edition(owner_id,'activate',course,edition_one)=edition_one;
 ASSERT public.manage_explore_private_edition(owner_id,'share',course,edition_one,p_profile=>'private-other') IS NULL;
 grant_one := public.manage_explore_private_edition(owner_id,'share',course,edition_one,p_profile=>'private-learner');
 ASSERT grant_one IS NOT NULL;
 ASSERT public.private_explore_grant('private-learner',grant_one::text)=edition_one;
 ASSERT public.private_explore_grant('private-other',grant_one::text) IS NULL;
 snapshot:=jsonb_build_object('version',1,'id',gen_random_uuid(),'language','en','guide',lesson->'guide','curated',
   jsonb_build_object('id',course,'version',1,'startingPoint','beginning','privateGrant',grant_one));
 ASSERT public.save_explore_guide('private-learner',learner_id,snapshot)='saved';
 ASSERT (SELECT count(*)=1 FROM public.read_explore_guides('private-learner',learner_id));
 ASSERT public.write_explore_caregiver_draft(owner_id,course,1,lesson)=2;
 ASSERT public.manage_explore_private_edition(owner_id,'stage',course,edition_two,2,lesson)=edition_two;
 SET LOCAL ROLE postgres;
 INSERT INTO storage.objects(bucket_id,name) VALUES ('explore-private-edition-media',edition_two::text || '/' || asset);
 SET LOCAL ROLE service_role;
 ASSERT public.manage_explore_private_edition(owner_id,'activate',course,edition_two)=edition_two;
 ASSERT public.private_explore_grant('private-learner',grant_one::text)=edition_one;
 ASSERT public.manage_explore_private_edition(owner_id,'share',course,edition_two,p_profile=>'private-learner') IS NULL;
 grant_two:=public.manage_explore_private_edition(owner_id,'share',course,edition_two,p_profile=>'private-learner',p_grant=>grant_one);
 ASSERT grant_two IS NOT NULL AND grant_two<>grant_one;
 ASSERT public.private_explore_grant('private-learner',grant_one::text) IS NULL;
 ASSERT (SELECT count(*)=0 FROM public.read_explore_guides('private-learner',learner_id));
 ASSERT public.save_explore_guide('private-learner',learner_id,snapshot)='access';
 FOR i IN 1..31 LOOP
  ordinary := jsonb_set(jsonb_set(snapshot,'{id}',to_jsonb(gen_random_uuid())),'{curated}',(snapshot->'curated')-'privateGrant');
  ASSERT public.save_explore_guide('private-learner',learner_id,ordinary)=CASE WHEN i=31 THEN 'limit' ELSE 'saved' END;
 END LOOP;
 ASSERT (SELECT count(*)=30 FROM public.read_explore_guides('private-learner',learner_id));
 ASSERT public.write_explore_caregiver_draft(owner_id,course,2,NULL)=3;
 ASSERT public.private_explore_grant('private-learner',grant_two::text)=edition_two;
 ASSERT public.manage_explore_private_edition(owner_id,'revise',course,edition_two)=edition_two;
 SET LOCAL ROLE postgres;
 ASSERT (SELECT private_base_id=edition_two AND revision=4 FROM public.explore_caregiver_drafts WHERE id=course);
 UPDATE public.profiles SET caregiver_id=other_id WHERE id='private-learner';
 SET LOCAL ROLE service_role;
 ASSERT public.private_explore_grant('private-learner',grant_two::text) IS NULL;
 SET LOCAL ROLE postgres;
 UPDATE public.profiles SET caregiver_id=owner_id WHERE id='private-learner';
 UPDATE private.caregiver_accounts SET status='suspended' WHERE auth_user_id=owner_id;
 SET LOCAL ROLE service_role;
 ASSERT public.private_explore_grant('private-learner',grant_two::text) IS NULL;
 SET LOCAL ROLE postgres;
 UPDATE private.caregiver_accounts SET status='approved' WHERE auth_user_id=owner_id;
 SET LOCAL ROLE authenticated;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'is_anonymous',false)::text,true);
 ASSERT (SELECT count(*)=1 FROM public.list_explore_owned_courses());
 ASSERT NOT has_table_privilege('authenticated','public.explore_private_editions','SELECT');
 ASSERT NOT public.withdraw_explore_recommendation('private-learner',grant_two);
 ASSERT NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='explore-private-edition-media');
 BEGIN
  INSERT INTO storage.objects(bucket_id,name) VALUES ('explore-private-edition-media','denied');
  RAISE EXCEPTION 'Storage insert should have been denied';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
 SET LOCAL ROLE anon;
 ASSERT NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='explore-private-edition-media');
 SET LOCAL ROLE service_role;
 ASSERT public.manage_explore_private_edition(owner_id,'archive',course,edition_two)=edition_two;
 ASSERT public.private_explore_grant('private-learner',grant_two::text) IS NULL;
 SET LOCAL ROLE postgres;
 ASSERT (SELECT count(*)=2 FROM public.explore_private_editions WHERE course_id=course AND state='archived');
 ASSERT (SELECT count(*)=1 FROM public.explore_saved_guides WHERE profile_id='private-learner' AND guide->'curated' ? 'privateGrant');
 ASSERT NOT EXISTS(SELECT 1 FROM public.explore_public_editions WHERE lesson_id=course);
END
$test$;
ROLLBACK;
