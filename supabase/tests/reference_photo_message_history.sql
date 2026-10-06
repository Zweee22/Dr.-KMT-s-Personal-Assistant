-- Run administratively after the forward migration; no persistent fixtures.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;
DO $tests$
DECLARE
  v_a text := '__photo_history_test_' || pg_catalog.gen_random_uuid()::text;
  v_b text := '__photo_history_test_' || pg_catalog.gen_random_uuid()::text;
  v_anon uuid := pg_catalog.gen_random_uuid();
  v_permanent uuid := pg_catalog.gen_random_uuid();
  v_photo uuid := pg_catalog.gen_random_uuid();
  v_foreign uuid := pg_catalog.gen_random_uuid();
  v_count bigint;
  v_role text;
BEGIN
  INSERT INTO auth.users(id,aud,role,is_anonymous)
    VALUES (v_anon,'authenticated','authenticated',true), (v_permanent,'authenticated','authenticated',false);
  INSERT INTO public.profiles(id,caregiver_id,end_user_auth_id)
    VALUES (v_a,v_permanent,v_anon), (v_b,v_permanent,NULL);
  INSERT INTO public.reference_photos(id,user_id,name,storage_path)
    VALUES (v_photo,v_a,'Fixture',v_a || '/fixture.png'), (v_foreign,v_b,'Other fixture',v_b || '/fixture.png');

  ASSERT public.persist_companion_end_user_exchange(v_anon,v_a,'Question','Answer',v_photo);
  ASSERT (SELECT pg_catalog.count(*)=2 FROM public.messages WHERE user_id=v_a);
  ASSERT (SELECT reference_photo_id=v_photo FROM public.messages WHERE user_id=v_a AND role='assistant');
  ASSERT (SELECT reference_photo_id IS NULL FROM public.messages WHERE user_id=v_a AND role='user');
  SELECT pg_catalog.count(*) INTO v_count FROM public.messages WHERE user_id=v_a;
  ASSERT NOT public.persist_companion_end_user_exchange(v_anon,v_a,'Question','Answer',v_foreign);
  ASSERT NOT public.persist_companion_end_user_exchange(v_anon,v_a,'Question','Answer',pg_catalog.gen_random_uuid());
  ASSERT NOT public.persist_companion_end_user_exchange(v_permanent,v_a,'Question','Answer',v_photo);
  ASSERT (SELECT pg_catalog.count(*)=v_count FROM public.messages WHERE user_id=v_a);
  ASSERT public.persist_companion_end_user_exchange(v_anon,v_a,'Plain question','Plain answer');
  ASSERT (SELECT reference_photo_id IS NULL FROM public.messages WHERE user_id=v_a AND content='Plain answer');

  -- Caregiver's ordinary direct insert path remains RLS-controlled.
  PERFORM pg_catalog.set_config('request.jwt.claims',pg_catalog.json_build_object('sub',v_permanent,'is_anonymous',false)::text,true);
  PERFORM pg_catalog.set_config('role','authenticated',true);
  INSERT INTO public.messages(user_id,role,content,reference_photo_id)
    VALUES (v_a,'user','Caregiver question',NULL), (v_a,'assistant','Caregiver answer',v_photo);
  BEGIN
    INSERT INTO public.messages(user_id,role,content,reference_photo_id)
      VALUES (v_a,'user','Invalid user attachment',v_photo);
    RAISE EXCEPTION 'Expected user-role rejection.';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO public.messages(user_id,role,content,reference_photo_id)
      VALUES (v_a,'user','First half',NULL), (v_a,'assistant','Invalid photo',v_foreign);
    RAISE EXCEPTION 'Expected cross-profile rejection.';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
  ASSERT NOT EXISTS(SELECT 1 FROM public.messages WHERE user_id=v_a AND content='First half');
  PERFORM pg_catalog.set_config('role','postgres',true);

  ASSERT public.release_companion_access(v_anon);
  ASSERT NOT public.persist_companion_end_user_exchange(v_anon,v_a,'Question','Answer',v_photo);
  UPDATE public.profiles SET end_user_auth_id=v_anon WHERE id=v_a;
  PERFORM public.revoke_companion_access(v_a);
  ASSERT NOT public.persist_companion_end_user_exchange(v_anon,v_a,'Question','Answer',v_photo);

  SELECT pg_catalog.count(*) INTO v_count FROM public.messages WHERE user_id=v_a;
  DELETE FROM public.reference_photos WHERE id=v_photo;
  ASSERT (SELECT pg_catalog.count(*)=v_count FROM public.messages WHERE user_id=v_a);
  ASSERT NOT EXISTS(SELECT 1 FROM public.messages WHERE user_id=v_a AND reference_photo_id IS NOT NULL);
  ASSERT EXISTS(SELECT 1 FROM public.messages WHERE user_id=v_a AND content='Answer');

  -- Preserve existing profile deletion semantics even with attached messages.
  INSERT INTO public.messages(user_id,role,content,reference_photo_id)
    VALUES (v_b,'assistant','Orphaned text retained',v_foreign);
  DELETE FROM public.profiles WHERE id=v_b;
  ASSERT EXISTS(SELECT 1 FROM public.messages WHERE content='Orphaned text retained' AND user_id IS NULL AND reference_photo_id IS NULL);

  FOREACH v_role IN ARRAY ARRAY['anon','authenticated'] LOOP
    ASSERT NOT pg_catalog.has_function_privilege(v_role,'public.persist_companion_end_user_exchange(uuid,text,text,text,uuid)','EXECUTE');
    ASSERT NOT pg_catalog.has_function_privilege(v_role,'public.persist_companion_end_user_exchange(uuid,text,text,text)','EXECUTE');
  END LOOP;
  ASSERT pg_catalog.has_function_privilege('service_role','public.persist_companion_end_user_exchange(uuid,text,text,text,uuid)','EXECUTE');
END;
$tests$;
-- Exercise deferred existence checks before discarding fixtures.
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;
