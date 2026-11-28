BEGIN;
SET LOCAL plpgsql.check_asserts = on;
-- A broad policy makes the bucket isolation an actual restrictive-policy test.
CREATE POLICY fixture_broad_storage ON storage.objects FOR ALL TO authenticated USING (true) WITH CHECK (true);
GRANT INSERT,UPDATE,DELETE ON storage.objects TO authenticated;
DO $test$
DECLARE
 owner uuid := gen_random_uuid();
 outsider uuid := gen_random_uuid();
 learner uuid := gen_random_uuid();
 admin uuid := '5d324683-522f-46ee-904e-47348d41e7ac';
 draft text := 'draft-' || gen_random_uuid();
 blocked text := 'draft-' || gen_random_uuid();
 asset text := gen_random_uuid() || '.webp';
 blank jsonb;
 illustrated jsonb;
BEGIN
 INSERT INTO auth.users(id,email,email_confirmed_at,is_anonymous) VALUES
 (owner,'draft-owner@example.invalid',now(),false),
 (outsider,'draft-outsider@example.invalid',now(),false),
 (learner,NULL,NULL,true);
 UPDATE private.caregiver_accounts SET status='approved' WHERE auth_user_id IN (owner,outsider);
 blank := jsonb_build_object('id',draft,'guide',jsonb_build_object('title','','steps',jsonb_build_array('{}'::jsonb)));
 illustrated := jsonb_set(blank,'{guide,steps,0,media}',jsonb_build_object('key',asset));
 INSERT INTO storage.objects(bucket_id,name) VALUES ('explore-caregiver-draft-media',asset);
 INSERT INTO public.explore_lesson_editions(lesson_id,language,version,content,published_by) VALUES
 ('adapt-test','en',1,'{"reviewDue":"2099-01-01"}',admin),
 ('adapt-test','en',2,'{"reviewDue":"2000-01-01"}',admin);
 INSERT INTO public.explore_public_editions(lesson_id,language,version,approved_by) VALUES ('adapt-test','en',1,admin);

 SET LOCAL ROLE service_role;
 ASSERT public.write_explore_caregiver_draft(owner,draft,0,blank,'adapt-test','en',1,'Original')=1;
 ASSERT public.write_explore_caregiver_draft(owner,blocked,0,blank || jsonb_build_object('id',blocked),'adapt-test','en',2,'Invalid') IS NULL;
 ASSERT public.write_explore_caregiver_draft(learner,blocked,0,blank) IS NULL;
 ASSERT public.write_explore_caregiver_draft(outsider,draft,1,illustrated) IS NULL;
 ASSERT public.write_explore_caregiver_draft(owner,draft,1,illustrated,p_upload=>asset)=2;
 ASSERT public.write_explore_caregiver_draft(owner,draft,1,blank) IS NULL;
 SET LOCAL ROLE postgres;
 ASSERT (SELECT owned_media=ARRAY[asset] FROM public.explore_caregiver_drafts WHERE id=draft);

 SET LOCAL ROLE authenticated;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'is_anonymous',false)::text,true);
 ASSERT NOT EXISTS(SELECT 1 FROM public.explore_caregiver_drafts WHERE id=draft);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',learner,'is_anonymous',true)::text,true);
 ASSERT NOT EXISTS(SELECT 1 FROM public.explore_caregiver_drafts WHERE id=draft);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner,'is_anonymous',false)::text,true);
 ASSERT (SELECT source_title='Original' AND revision=2 FROM public.explore_caregiver_drafts WHERE id=draft);
 ASSERT NOT has_table_privilege('authenticated','public.explore_caregiver_drafts','UPDATE');
 ASSERT NOT has_function_privilege('authenticated','public.write_explore_caregiver_draft(uuid,text,integer,jsonb,text,text,integer,text,text)','EXECUTE');
 ASSERT NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='explore-caregiver-draft-media');
 BEGIN
  INSERT INTO storage.objects(bucket_id,name) VALUES ('explore-caregiver-draft-media','forged');
  RAISE EXCEPTION 'Direct storage writes must fail';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
 SET LOCAL ROLE anon;
 ASSERT NOT has_table_privilege('anon','public.explore_caregiver_drafts','SELECT');
 SET LOCAL ROLE postgres;
 UPDATE public.explore_public_editions SET version=2 WHERE lesson_id='adapt-test';
 SET LOCAL ROLE service_role;
 ASSERT public.write_explore_caregiver_draft(owner,blocked,0,blank || jsonb_build_object('id',blocked),'adapt-test','en',2,'Expired') IS NULL;
 SET LOCAL ROLE postgres;
 UPDATE public.explore_public_editions SET version=1,withdrawn_at=now() WHERE lesson_id='adapt-test';
 SET LOCAL ROLE service_role;
 ASSERT public.write_explore_caregiver_draft(owner,blocked,0,blank || jsonb_build_object('id',blocked),'adapt-test','en',1,'Withdrawn') IS NULL;
 ASSERT public.write_explore_caregiver_draft(owner,draft,2,blank)=3;
 ASSERT (SELECT retired_media=ARRAY[asset] FROM public.explore_caregiver_drafts WHERE id=draft);
 SET LOCAL ROLE postgres;
 ASSERT (SELECT source_title='Original' AND owned_media=ARRAY[]::text[] FROM public.explore_caregiver_drafts WHERE id=draft);
 UPDATE private.caregiver_accounts SET status='suspended' WHERE auth_user_id=owner;
 SET LOCAL ROLE authenticated;
 ASSERT NOT EXISTS(SELECT 1 FROM public.explore_caregiver_drafts WHERE id=draft);
 SET LOCAL ROLE service_role;
 ASSERT public.write_explore_caregiver_draft(owner,draft,3,NULL) IS NULL;
 SET LOCAL ROLE postgres;
 UPDATE private.caregiver_accounts SET status='approved' WHERE auth_user_id=owner;
 SET LOCAL ROLE service_role;
 ASSERT public.write_explore_caregiver_draft(owner,draft,3,NULL)=4;
 SET LOCAL ROLE authenticated;
 ASSERT NOT EXISTS(SELECT 1 FROM public.explore_caregiver_drafts WHERE id=draft);
 SET LOCAL ROLE postgres;
 ASSERT (SELECT content='{}'::jsonb FROM public.explore_caregiver_drafts WHERE id=draft);
END;
$test$;
ROLLBACK;
