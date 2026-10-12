-- Disposable Supabase ONLY. Apply foundation, timezone, 2B.2A and 2B.2B first.
-- Synthetic fixtures, rollback-only. Never run against production.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;
DO $test$
DECLARE
  owner_id uuid := pg_catalog.gen_random_uuid(); foreign_id uuid := pg_catalog.gen_random_uuid();
  parent_id uuid := pg_catalog.gen_random_uuid(); old_parent uuid := pg_catalog.gen_random_uuid();
  unapproved_id uuid := pg_catalog.gen_random_uuid();
  profile text := pg_catalog.gen_random_uuid()::text; other_profile text := pg_catalog.gen_random_uuid()::text;
  slot uuid; version_id uuid; occurrence uuid; gap_id uuid; today date; yesterday date;
  day jsonb; result jsonb; request_id uuid := pg_catalog.gen_random_uuid(); review_request uuid := pg_catalog.gen_random_uuid();
  utc_time timestamptz; count_before integer; candidates integer;
BEGIN
  INSERT INTO auth.users(id,is_anonymous,email,email_confirmed_at) VALUES
    (owner_id,false,'ack-owner@example.invalid',now()),(foreign_id,false,'ack-other@example.invalid',now()),
    (unapproved_id,false,'ack-unapproved@example.invalid',now()),(parent_id,true,NULL,NULL),(old_parent,true,NULL,NULL);
  INSERT INTO private.approved_caregivers(email,auth_user_id) VALUES
    ('ack-owner@example.invalid',owner_id),('ack-other@example.invalid',foreign_id);
  INSERT INTO public.profiles(id,caregiver_id,end_user_auth_id,timezone) VALUES
    (profile,owner_id,parent_id,'Asia/Yangon'),(other_profile,unapproved_id,NULL,'Asia/Yangon');
  -- Legitimate mapped parent also requires an active pairing row. Synthetic verifier only.
  INSERT INTO public.companion_access_codes(profile_id,code_verifier,pairing_id)
    VALUES(profile,pg_catalog.decode(pg_catalog.repeat('00',32),'hex'),pg_catalog.repeat('A',43));
  today := (clock_timestamp() AT TIME ZONE 'Asia/Yangon')::date; yesterday := today-1;
  INSERT INTO public.medication_schedules(profile_id,creation_request_id,dose_index,creation_payload)
    VALUES(profile,pg_catalog.gen_random_uuid(),1,'{}') RETURNING id INTO slot;
  INSERT INTO public.medication_schedule_versions(schedule_id,profile_id,version,medication_name,instructions,local_time,weekdays,state,timezone_snapshot,effective_from)
    VALUES(slot,profile,1,'Synthetic original','Original instructions','08:00',ARRAY[1,2,3,4,5,6,7],'active','Asia/Yangon',(today-10)::timestamp AT TIME ZONE 'Asia/Yangon') RETURNING id INTO version_id;
  PERFORM pg_catalog.set_config('role','service_role',true);
  day := public.get_medication_day(profile,parent_id,today);
  ASSERT jsonb_array_length(day->'occurrences')=1;
  ASSERT day->'occurrences'->0->'status' = 'null'::jsonb, 'Never invent acknowledgment';
  occurrence := (day->'occurrences'->0->>'id')::uuid;
  ASSERT public.get_medication_day(profile,owner_id,today)->'occurrences' = day->'occurrences';
  ASSERT public.get_medication_day(profile,parent_id,today)->'occurrences' = day->'occurrences', 'Materialization idempotent';
  BEGIN PERFORM public.get_medication_day(profile,foreign_id,today); RAISE EXCEPTION 'Foreign owner read allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.get_medication_day(other_profile,unapproved_id,today); RAISE EXCEPTION 'Unapproved owner read allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.get_medication_day(profile,old_parent,today); RAISE EXCEPTION 'Stale parent read allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.get_medication_day(profile,parent_id,today-90); RAISE EXCEPTION 'Old date allowed'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.get_medication_day(profile,parent_id,today+1); RAISE EXCEPTION 'Future date allowed'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.acknowledge_medication(occurrence,owner_id,request_id,0,'taken'); RAISE EXCEPTION 'Caregiver report allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.acknowledge_medication(occurrence,old_parent,request_id,0,'taken'); RAISE EXCEPTION 'Stale parent report allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.acknowledge_medication(occurrence,parent_id,request_id,0,'invalid'); RAISE EXCEPTION 'Invalid status allowed'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  result := public.acknowledge_medication(occurrence,parent_id,request_id,0,'taken');
  ASSERT result->>'revision'='1';
  ASSERT public.acknowledge_medication(occurrence,parent_id,request_id,0,'taken')=result, 'Idempotent replay returns original report';
  BEGIN PERFORM public.acknowledge_medication(occurrence,parent_id,request_id,0,'not_yet'); RAISE EXCEPTION 'Changed retry allowed'; EXCEPTION WHEN serialization_failure THEN NULL; END;
  BEGIN PERFORM public.acknowledge_medication(occurrence,parent_id,pg_catalog.gen_random_uuid(),0,'not_sure'); RAISE EXCEPTION 'Stale revision allowed'; EXCEPTION WHEN serialization_failure THEN NULL; END;
  PERFORM public.acknowledge_medication(occurrence,parent_id,pg_catalog.gen_random_uuid(),1,'not_sure');
  day := public.get_medication_day(profile,parent_id,today);
  ASSERT day->'occurrences'->0->>'status'='not_sure';
  ASSERT jsonb_array_length(day->'occurrences'->0->'reports')=2, 'Corrections preserve earlier reports';
  ASSERT day->'occurrences'->0->>'reportedAt' IS NOT NULL;
  ASSERT NOT (day->'occurrences'->0 ? 'actor_id'), 'No audit identity disclosure';
  PERFORM pg_catalog.set_config('role','postgres',true);
  ASSERT (SELECT count(*) FROM public.medication_acknowledgment_events WHERE occurrence_id=occurrence)=2;
  BEGIN UPDATE public.medication_acknowledgment_events SET status='taken' WHERE occurrence_id=occurrence; RAISE EXCEPTION 'Audit modified'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN DELETE FROM public.medication_occurrences WHERE id=occurrence; RAISE EXCEPTION 'Occurrence deleted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  -- Preserve dates/snapshots after profile timezone changes and versions change.
  PERFORM public.get_medication_day(profile,owner_id,yesterday);
  UPDATE public.medication_schedule_versions SET effective_until=today::timestamp AT TIME ZONE 'Asia/Yangon' WHERE id=version_id;
  INSERT INTO public.medication_schedule_versions(schedule_id,profile_id,version,medication_name,instructions,local_time,weekdays,state,timezone_snapshot,effective_from)
    VALUES(slot,profile,2,'Changed name','Changed instructions','09:00',ARRAY[1,2,3,4,5,6,7],'active','Europe/Berlin',today::timestamp AT TIME ZONE 'Asia/Yangon');
  UPDATE public.profiles SET timezone='Europe/Berlin' WHERE id=profile;
  day := public.get_medication_day(profile,parent_id,yesterday);
  ASSERT day->'occurrences'->0->>'localDate'=yesterday::text;
  ASSERT day->'occurrences'->0->>'timezone'='Asia/Yangon';
  ASSERT day->'occurrences'->0->>'name'='Synthetic original';
  ASSERT (SELECT count(*) FROM public.medication_occurrences WHERE schedule_id=slot AND local_date=today)=1;
  -- Two valid versions in different zones on the same original day: do not guess or duplicate.
  UPDATE public.profiles SET timezone='Asia/Yangon' WHERE id=profile;
  UPDATE public.medication_schedule_versions SET effective_until=(today+1)::timestamp AT TIME ZONE 'UTC' WHERE schedule_id=slot AND version=2;
  INSERT INTO public.medication_schedules(profile_id,creation_request_id,dose_index,creation_payload) VALUES(profile,pg_catalog.gen_random_uuid(),1,'{}') RETURNING id INTO slot;
  INSERT INTO public.medication_schedule_versions(schedule_id,profile_id,version,medication_name,instructions,local_time,weekdays,state,timezone_snapshot,effective_from,effective_until) VALUES
    (slot,profile,1,'Ambiguous','', '08:00',ARRAY[1,2,3,4,5,6,7],'active','Asia/Yangon',(yesterday-1)::timestamp AT TIME ZONE 'UTC',yesterday::timestamp AT TIME ZONE 'UTC' + interval '4 hours'),
    (slot,profile,2,'Ambiguous new','', '10:00',ARRAY[1,2,3,4,5,6,7],'active','Europe/Berlin',yesterday::timestamp AT TIME ZONE 'UTC' + interval '4 hours',NULL);
  day := public.get_medication_day(profile,parent_id,yesterday);
  ASSERT (day->>'ambiguousCount')::integer=1;
  ASSERT NOT EXISTS (SELECT 1 FROM public.medication_occurrences WHERE schedule_id=slot AND local_date=yesterday);
  -- First fold instant, no silent gap normalization, midnight and Myanmar offset.
  ASSERT private.medication_first_instant('2026-10-25','02:30','Europe/Berlin')='2026-10-25 00:30Z'::timestamptz;
  ASSERT private.medication_first_instant('2026-03-29','02:30','Europe/Berlin') IS NULL;
  ASSERT private.medication_first_instant('2026-10-12','00:00','Asia/Yangon')='2026-10-11 17:30Z'::timestamptz;
  -- Synthetic unresolved gap: review operates on immutable original date/zone.
  SELECT id INTO version_id FROM public.medication_schedule_versions WHERE schedule_id=slot AND version=1;
  INSERT INTO public.medication_occurrences(profile_id,schedule_id,schedule_version_id,local_date,local_time,timezone_snapshot,medication_name,instructions,scheduled_at,requires_time_review)
    VALUES(profile,slot,version_id,yesterday,'02:30','Europe/Berlin','Gap fixture','',NULL,true) RETURNING id INTO gap_id;
  PERFORM pg_catalog.set_config('role','service_role',true);
  BEGIN PERFORM public.acknowledge_medication(gap_id,parent_id,pg_catalog.gen_random_uuid(),0,'taken'); RAISE EXCEPTION 'Unreviewed gap acknowledged'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.review_medication_time(profile,parent_id,gap_id,review_request,'skip',NULL); RAISE EXCEPTION 'Parent time review allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM public.review_medication_time(profile,owner_id,gap_id,review_request,'skip',NULL);
  PERFORM public.review_medication_time(profile,owner_id,gap_id,review_request,'skip',NULL);
  BEGIN PERFORM public.review_medication_time(profile,owner_id,gap_id,pg_catalog.gen_random_uuid(),'time','03:00'); RAISE EXCEPTION 'Concurrent review allowed'; EXCEPTION WHEN serialization_failure THEN NULL; END;
  BEGIN PERFORM public.acknowledge_medication(gap_id,parent_id,pg_catalog.gen_random_uuid(),0,'taken'); RAISE EXCEPTION 'Skipped gap acknowledged'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  PERFORM pg_catalog.set_config('role','postgres',true);
  INSERT INTO public.medication_schedules(profile_id,creation_request_id,dose_index,creation_payload) VALUES(profile,pg_catalog.gen_random_uuid(),1,'{}') RETURNING id INTO slot;
  INSERT INTO public.medication_schedule_versions(schedule_id,profile_id,version,medication_name,instructions,local_time,weekdays,state,timezone_snapshot,effective_from)
    VALUES(slot,profile,1,'Time review fixture','','02:30',ARRAY[1,2,3,4,5,6,7],'active','Europe/Berlin',(today-10)::timestamp AT TIME ZONE 'UTC') RETURNING id INTO version_id;
  INSERT INTO public.medication_occurrences(profile_id,schedule_id,schedule_version_id,local_date,local_time,timezone_snapshot,medication_name,instructions,scheduled_at,requires_time_review)
    VALUES(profile,slot,version_id,yesterday,'02:30','Europe/Berlin','Time review fixture','',NULL,true) RETURNING id INTO gap_id;
  PERFORM pg_catalog.set_config('role','service_role',true);
  PERFORM public.review_medication_time(profile,owner_id,gap_id,pg_catalog.gen_random_uuid(),'time','12:00');
  PERFORM public.acknowledge_medication(gap_id,parent_id,pg_catalog.gen_random_uuid(),0,'not_yet');
  ASSERT EXISTS (SELECT 1 FROM public.medication_time_resolution_events WHERE occurrence_id=gap_id AND resolved_local_time=time '12:00');
  ASSERT EXISTS (SELECT 1 FROM public.medication_occurrences WHERE id=gap_id AND local_time=time '02:30' AND scheduled_at IS NULL), 'Review never overwrites original time';
  -- RLS: current parent/owner read; foreign and revoked parent denied; browser writes/RPC denied.
  PERFORM pg_catalog.set_config('request.jwt.claims',pg_catalog.jsonb_build_object('sub',parent_id)::text,true);
  PERFORM pg_catalog.set_config('role','authenticated',true);
  ASSERT (SELECT count(*) FROM public.medication_occurrences WHERE profile_id=profile)>0;
  ASSERT (SELECT count(*) FROM public.medication_acknowledgment_events WHERE occurrence_id=occurrence)=2;
  ASSERT NOT pg_catalog.has_column_privilege('authenticated','public.medication_acknowledgment_events','actor_id','SELECT');
  BEGIN PERFORM public.acknowledge_medication(occurrence,parent_id,pg_catalog.gen_random_uuid(),2,'taken'); RAISE EXCEPTION 'Browser RPC allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM pg_catalog.set_config('request.jwt.claims',pg_catalog.jsonb_build_object('sub',foreign_id)::text,true);
  ASSERT (SELECT count(*) FROM public.medication_occurrences WHERE profile_id=profile)=0;
  PERFORM pg_catalog.set_config('role','postgres',true);
  UPDATE public.profiles SET end_user_auth_id=NULL WHERE id=profile;
  PERFORM pg_catalog.set_config('role','service_role',true);
  BEGIN PERFORM public.acknowledge_medication(occurrence,parent_id,pg_catalog.gen_random_uuid(),2,'taken'); RAISE EXCEPTION 'Released parent allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM pg_catalog.set_config('request.jwt.claims',pg_catalog.jsonb_build_object('sub',parent_id)::text,true);
  PERFORM pg_catalog.set_config('role','authenticated',true);
  ASSERT (SELECT count(*) FROM public.medication_occurrences WHERE profile_id=profile)=0;
  PERFORM pg_catalog.set_config('role','postgres',true);
  ASSERT NOT pg_catalog.has_table_privilege('anon','public.medication_occurrences','SELECT');
  ASSERT NOT pg_catalog.has_table_privilege('authenticated','public.medication_acknowledgment_events','INSERT');
  ASSERT pg_catalog.has_function_privilege('service_role','public.get_medication_day(text,uuid,date)','EXECUTE');
  -- Disabled owner and an anonymous-to-permanent conversion cannot retain eligibility.
  UPDATE private.approved_caregivers SET enabled=false WHERE auth_user_id=owner_id;
  BEGIN PERFORM public.get_medication_day(profile,owner_id,today); RAISE EXCEPTION 'Disabled owner read allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE private.approved_caregivers SET enabled=true WHERE auth_user_id=owner_id;
  UPDATE public.profiles SET end_user_auth_id=parent_id WHERE id=profile;
  UPDATE auth.users SET is_anonymous=false WHERE id=parent_id;
  BEGIN PERFORM public.get_medication_day(profile,parent_id,today); RAISE EXCEPTION 'Converted parent read allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE auth.users SET is_anonymous=true WHERE id=parent_id;
  DELETE FROM public.companion_access_codes WHERE profile_id=profile;
  BEGIN PERFORM public.get_medication_day(profile,parent_id,today); RAISE EXCEPTION 'Revoked pairing read allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  -- Paused/archived versions and excluded weekdays do not materialize doses.
  FOR count_before IN 1..3 LOOP
    INSERT INTO public.medication_schedules(profile_id,creation_request_id,dose_index,creation_payload) VALUES(profile,pg_catalog.gen_random_uuid(),1,'{}') RETURNING id INTO slot;
    INSERT INTO public.medication_schedule_versions(schedule_id,profile_id,version,medication_name,instructions,local_time,weekdays,state,timezone_snapshot,effective_from)
      VALUES(slot,profile,1,'Inactive fixture','','08:00',CASE WHEN count_before=3 THEN ARRAY[((EXTRACT(ISODOW FROM yesterday)::integer)%7)+1]::smallint[] ELSE ARRAY[1,2,3,4,5,6,7]::smallint[] END,
        CASE count_before WHEN 1 THEN 'paused' WHEN 2 THEN 'archived' ELSE 'active' END,'Asia/Yangon',(today-10)::timestamp AT TIME ZONE 'UTC');
    PERFORM public.get_medication_day(profile,owner_id,yesterday);
    ASSERT NOT EXISTS (SELECT 1 FROM public.medication_occurrences WHERE schedule_id=slot AND local_date=yesterday);
  END LOOP;
  SELECT count(*) INTO count_before FROM public.medication_occurrences WHERE profile_id=profile;
  FOR candidates IN 1..129 LOOP
    INSERT INTO public.medication_schedules(profile_id,creation_request_id,dose_index,creation_payload) VALUES(profile,pg_catalog.gen_random_uuid(),1,'{}') RETURNING id INTO slot;
    INSERT INTO public.medication_schedule_versions(schedule_id,profile_id,version,medication_name,instructions,local_time,weekdays,state,timezone_snapshot,effective_from)
      VALUES(slot,profile,1,'Bound fixture','','08:00',ARRAY[1,2,3,4,5,6,7],'paused','Asia/Yangon',(today-10)::timestamp AT TIME ZONE 'UTC');
  END LOOP;
  BEGIN PERFORM public.get_medication_day(profile,owner_id,yesterday); RAISE EXCEPTION 'Materialization bound bypassed'; EXCEPTION WHEN program_limit_exceeded THEN NULL; END;
  ASSERT (SELECT count(*) FROM public.medication_occurrences WHERE profile_id=profile)=count_before, 'Bounded failure is atomic';
END;
$test$;
ROLLBACK;
