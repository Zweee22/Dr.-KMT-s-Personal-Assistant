-- Disposable database ONLY, after approval/timezone/medication migrations.
-- Synthetic data only. Run as postgres; never use production.
-- If any assertion fails, explicitly ROLLBACK before continuing.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;
DO $test$
DECLARE
  owner_id uuid := pg_catalog.gen_random_uuid();
  foreign_id uuid := pg_catalog.gen_random_uuid();
  unapproved_id uuid := pg_catalog.gen_random_uuid();
  parent_id uuid := pg_catalog.gen_random_uuid();
  profile text := pg_catalog.gen_random_uuid()::text;
  other_profile text := pg_catalog.gen_random_uuid()::text;
  request_id uuid := pg_catalog.gen_random_uuid();
  ids jsonb; slot uuid; input jsonb;
  old_boundary timestamptz;
  latest public.medication_schedule_versions%ROWTYPE;
  total integer;
BEGIN
  INSERT INTO auth.users(id,is_anonymous,email,email_confirmed_at)
    VALUES(owner_id,false,'med-owner@example.invalid',now()),
          (foreign_id,false,'med-other@example.invalid',now()),
          (unapproved_id,false,'med-unapproved@example.invalid',now()),
          (parent_id,true,NULL,NULL);
  INSERT INTO private.approved_caregivers(email,auth_user_id)
    VALUES('med-owner@example.invalid',owner_id),('med-other@example.invalid',foreign_id);
  INSERT INTO public.profiles(id,caregiver_id,end_user_auth_id,timezone)
    VALUES(profile,owner_id,parent_id,'Asia/Yangon'),(other_profile,unapproved_id,NULL,'Asia/Yangon');
  input := pg_catalog.jsonb_build_object('action','create','requestId',request_id,'name','Synthetic medication','instructions','Synthetic instructions','times',ARRAY['08:00','20:00'],'weekdays',ARRAY[1,2,3,4,5,6,7]);
  PERFORM pg_catalog.set_config('role','service_role',true);
  ids := public.manage_caregiver_medication(profile,owner_id,input);
  slot := (ids -> 'ids' ->> 0)::uuid;
  ASSERT pg_catalog.jsonb_array_length(ids -> 'ids') = 2;
  ASSERT public.manage_caregiver_medication(profile,owner_id,input) = ids, 'Create retry must return same schedules';
  BEGIN
    PERFORM public.manage_caregiver_medication(profile,owner_id,input || '{"name":"Changed retry"}'::jsonb);
    RAISE EXCEPTION 'Changed idempotent payload allowed';
  EXCEPTION WHEN serialization_failure THEN NULL; END;
  BEGIN
    PERFORM public.manage_caregiver_medication(profile,foreign_id,input);
    RAISE EXCEPTION 'Foreign caregiver allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.manage_caregiver_medication(other_profile,unapproved_id,input);
    RAISE EXCEPTION 'Unapproved owner allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.manage_caregiver_medication(profile,parent_id,input);
    RAISE EXCEPTION 'Anonymous parent mutation allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.manage_caregiver_medication(profile,owner_id,input || '{"times":["24:00"]}'::jsonb);
    RAISE EXCEPTION 'Invalid time allowed';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM public.manage_caregiver_medication(profile,owner_id,input || '{"weekdays":[0]}'::jsonb);
    RAISE EXCEPTION 'Invalid weekday allowed';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM public.manage_caregiver_medication(profile,owner_id,input || '{"times":["08:00","08:00"]}'::jsonb);
    RAISE EXCEPTION 'Duplicate dose times allowed';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  PERFORM public.manage_caregiver_medication(profile,owner_id,pg_catalog.jsonb_build_object('action','pause','scheduleId',slot,'expectedVersion',1));
  SELECT * INTO latest FROM public.medication_schedule_versions WHERE schedule_id = slot AND effective_until IS NULL;
  old_boundary := (((clock_timestamp() AT TIME ZONE 'Asia/Yangon')::date+1)::timestamp AT TIME ZONE 'Asia/Yangon');
  ASSERT latest.version = 2 AND latest.state = 'paused' AND latest.effective_from = old_boundary;
  ASSERT EXISTS (SELECT 1 FROM public.medication_schedule_versions WHERE schedule_id = slot AND version = 1 AND state = 'active' AND effective_until = old_boundary);
  BEGIN
    PERFORM public.manage_caregiver_medication(profile,owner_id,pg_catalog.jsonb_build_object('action','resume','scheduleId',slot,'expectedVersion',1));
    RAISE EXCEPTION 'Stale version allowed';
  EXCEPTION WHEN serialization_failure THEN NULL; END;
  PERFORM public.manage_caregiver_medication(profile,owner_id,pg_catalog.jsonb_build_object('action','resume','scheduleId',slot,'expectedVersion',2));
  ASSERT EXISTS (SELECT 1 FROM public.medication_schedule_versions WHERE schedule_id = slot AND version = 2 AND effective_from = effective_until), 'Superseded pending history retained';
  ASSERT public.set_caregiver_profile_timezone(profile,owner_id,'Europe/Berlin') = 'Europe/Berlin';
  SELECT * INTO latest FROM public.medication_schedule_versions WHERE schedule_id = slot AND effective_until IS NULL;
  ASSERT latest.version = 4 AND latest.timezone_snapshot = 'Europe/Berlin' AND latest.effective_from = old_boundary;
  ASSERT EXISTS (SELECT 1 FROM public.medication_schedule_versions WHERE schedule_id = slot AND version = 1 AND timezone_snapshot = 'Asia/Yangon');
  ASSERT latest.dst_gap_policy = 'require_review';
  BEGIN
    PERFORM public.set_caregiver_profile_timezone(profile,foreign_id,'UTC');
    RAISE EXCEPTION 'Foreign timezone change allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM public.manage_caregiver_medication(profile,owner_id,pg_catalog.jsonb_build_object('action','edit','scheduleId',slot,'expectedVersion',4,'name','Edited medication','instructions','','times',ARRAY['02:30'],'weekdays',ARRAY[1,3,5]));
  SELECT * INTO latest FROM public.medication_schedule_versions WHERE schedule_id = slot AND effective_until IS NULL;
  ASSERT latest.version = 5 AND latest.local_time = time '02:30' AND latest.weekdays = ARRAY[1,3,5]::smallint[];
  ASSERT latest.effective_from >= old_boundary AND latest.dst_gap_policy = 'require_review';
  ASSERT EXISTS (SELECT 1 FROM public.medication_schedule_versions WHERE schedule_id = slot AND version = 1 AND medication_name = 'Synthetic medication');
  PERFORM public.manage_caregiver_medication(profile,owner_id,pg_catalog.jsonb_build_object('action','archive','scheduleId',slot,'expectedVersion',5));
  SELECT * INTO latest FROM public.medication_schedule_versions WHERE schedule_id = slot AND effective_until IS NULL;
  ASSERT latest.state = 'archived' AND latest.version = 6;
  BEGIN
    PERFORM public.manage_caregiver_medication(profile,owner_id,pg_catalog.jsonb_build_object('action','resume','scheduleId',slot,'expectedVersion',6));
    RAISE EXCEPTION 'Archived slot resumed';
  EXCEPTION WHEN serialization_failure THEN NULL; END;
  -- Interval integrity: no pair of nonempty versions overlaps.
  ASSERT NOT EXISTS (
    SELECT 1 FROM public.medication_schedule_versions a JOIN public.medication_schedule_versions b
      ON a.schedule_id=b.schedule_id AND a.version<b.version
    WHERE tstzrange(a.effective_from,a.effective_until,'[)') && tstzrange(b.effective_from,b.effective_until,'[)')
  );
  PERFORM pg_catalog.set_config('role','postgres',true);
  SELECT count(*) INTO total FROM public.medication_schedule_versions WHERE profile_id=profile;
  UPDATE private.approved_caregivers SET enabled=false WHERE auth_user_id=owner_id;
  PERFORM pg_catalog.set_config('role','service_role',true);
  BEGIN
    PERFORM public.manage_caregiver_medication(profile,owner_id,input);
    RAISE EXCEPTION 'Disabled caregiver mutation allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM pg_catalog.set_config('role','postgres',true);
  ASSERT (SELECT count(*) FROM public.medication_schedule_versions WHERE profile_id=profile)=total;
  UPDATE private.approved_caregivers SET enabled=true WHERE auth_user_id=owner_id;
  PERFORM pg_catalog.set_config('request.jwt.claims',pg_catalog.jsonb_build_object('sub',owner_id)::text,true);
  PERFORM pg_catalog.set_config('role','authenticated',true);
  ASSERT (SELECT count(*) FROM public.medication_schedule_versions WHERE profile_id=profile)=total;
  BEGIN
    PERFORM public.manage_caregiver_medication(profile,owner_id,input);
    RAISE EXCEPTION 'Browser RPC execution allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    UPDATE public.medication_schedule_versions SET medication_name='tampered' WHERE profile_id=profile;
    RAISE EXCEPTION 'Browser update allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM pg_catalog.set_config('request.jwt.claims',pg_catalog.jsonb_build_object('sub',foreign_id)::text,true);
  ASSERT (SELECT count(*) FROM public.medication_schedule_versions WHERE profile_id=profile)=0;
  PERFORM pg_catalog.set_config('request.jwt.claims',pg_catalog.jsonb_build_object('sub',parent_id)::text,true);
  ASSERT (SELECT count(*) FROM public.medication_schedule_versions WHERE profile_id=profile)=0;
  PERFORM pg_catalog.set_config('role','postgres',true);
  ASSERT NOT pg_catalog.has_table_privilege('anon','public.medication_schedule_versions','SELECT');
  ASSERT NOT pg_catalog.has_table_privilege('authenticated','public.medication_schedules','INSERT');
  ASSERT NOT pg_catalog.has_function_privilege('authenticated','public.set_caregiver_profile_timezone(text,uuid,text)','EXECUTE');
  ASSERT pg_catalog.has_function_privilege('service_role','public.manage_caregiver_medication(text,uuid,jsonb)','EXECUTE');
END;
$test$;
ROLLBACK;
