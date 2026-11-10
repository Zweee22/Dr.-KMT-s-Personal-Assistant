-- DISPOSABLE LOCAL DATABASE ONLY after the prepared lifecycle migration.
-- NOT EXECUTED. Never run against the live thesis/Production project.
-- Creates synthetic Auth/profile rows inside a rollback transaction.
BEGIN;
SET LOCAL plpgsql.check_asserts=on;
DO $test$
DECLARE caregiver uuid:=gen_random_uuid(); parent uuid:=gen_random_uuid(); profile text:=gen_random_uuid()::text;
 admin uuid:='5d324683-522f-46ee-904e-47348d41e7ac'; rev bigint; denied boolean:=false;
BEGIN
 INSERT INTO auth.users(id,aud,role,email,email_confirmed_at,is_anonymous)
 VALUES(caregiver,'authenticated','authenticated','lifecycle-test@example.invalid',now(),false),
 (parent,'authenticated','authenticated',NULL,NULL,true);
 ASSERT (SELECT status='pending' FROM private.caregiver_accounts WHERE auth_user_id=caregiver);
 ASSERT NOT EXISTS(SELECT 1 FROM private.caregiver_accounts WHERE auth_user_id=parent);
 INSERT INTO public.profiles(id,caregiver_id,end_user_auth_id) VALUES(profile,caregiver,parent);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',caregiver,'is_anonymous',false)::text,true);
 PERFORM set_config('role','authenticated',true);
 ASSERT NOT public.is_approved_caregiver();
 ASSERT (SELECT count(*)=0 FROM public.profiles WHERE id=profile);
 BEGIN PERFORM public.admin_manage_caregiver(caregiver,'approve',1,NULL); RAISE EXCEPTION 'Non-admin approved self'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('role','postgres',true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',admin,'is_anonymous',false)::text,true);
 ASSERT public.is_explore_admin();
 PERFORM public.admin_manage_caregiver(caregiver,'approve',1,NULL);
 ASSERT EXISTS(SELECT 1 FROM private.approved_caregivers WHERE auth_user_id=caregiver AND enabled);
 BEGIN PERFORM public.admin_manage_caregiver(caregiver,'suspend',1,NULL); RAISE EXCEPTION 'Stale revision accepted'; EXCEPTION WHEN serialization_failure THEN NULL; END;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',caregiver,'is_anonymous',false)::text,true);
 PERFORM set_config('role','authenticated',true);
 ASSERT public.is_approved_caregiver(); ASSERT (SELECT count(*)=1 FROM public.profiles WHERE id=profile);
 PERFORM set_config('role','postgres',true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',admin,'is_anonymous',false)::text,true);
 PERFORM public.admin_manage_caregiver(caregiver,'suspend',2,NULL);
 ASSERT NOT EXISTS(SELECT 1 FROM private.approved_caregivers WHERE auth_user_id=caregiver AND enabled);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',caregiver,'is_anonymous',false)::text,true);
 PERFORM set_config('role','authenticated',true);
 ASSERT NOT public.is_approved_caregiver(); ASSERT (SELECT count(*)=0 FROM public.profiles WHERE id=profile);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',parent,'is_anonymous',true)::text,true);
 ASSERT NOT public.is_approved_caregiver(); ASSERT (SELECT count(*)=1 FROM public.profiles WHERE id=profile);
 PERFORM set_config('role','postgres',true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',admin,'is_anonymous',false)::text,true);
 PERFORM public.admin_manage_caregiver(caregiver,'reactivate',3,NULL);
 SELECT revision INTO rev FROM private.caregiver_accounts WHERE auth_user_id=admin;
 BEGIN PERFORM public.admin_manage_caregiver(admin,'suspend',rev,NULL); RAISE EXCEPTION 'Admin suspended'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN DELETE FROM private.caregiver_accounts WHERE auth_user_id=admin; EXCEPTION WHEN raise_exception THEN denied:=true; END;
 ASSERT denied,'Protected administrator deletion was not rejected';
 ASSERT EXISTS(SELECT 1 FROM private.caregiver_accounts WHERE auth_user_id=admin AND status='approved');
 ASSERT NOT has_table_privilege('authenticated','private.caregiver_accounts','UPDATE');
 ASSERT NOT has_function_privilege('anon','public.admin_list_caregivers(integer,text)','EXECUTE');
 ASSERT NOT has_function_privilege('service_role','public.admin_manage_caregiver(uuid,text,bigint,text)','EXECUTE');
END $test$;
ROLLBACK;
