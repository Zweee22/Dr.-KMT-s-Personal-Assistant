-- Disposable test database ONLY; synthetic identities and rollback cleanup.
BEGIN;
DO $test$
DECLARE
  approved uuid := pg_catalog.gen_random_uuid();
  unapproved uuid := pg_catalog.gen_random_uuid();
  companion uuid := pg_catalog.gen_random_uuid();
  profile_id text := pg_catalog.gen_random_uuid()::text;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, email_confirmed_at, is_anonymous)
  VALUES (approved, 'authenticated', 'authenticated', 'approved@example.invalid', now(), false),
         (unapproved, 'authenticated', 'authenticated', 'unapproved@example.invalid', now(), false),
         (companion, 'authenticated', 'authenticated', NULL, NULL, true);
  INSERT INTO private.approved_caregivers (email, auth_user_id)
    VALUES ('approved@example.invalid', approved);
  INSERT INTO public.profiles (id, caregiver_id, end_user_auth_id)
    VALUES (profile_id, approved, companion);
  ASSERT public.before_user_created_caregiver_approval('{"user":{"is_anonymous":true}}') = '{}'::jsonb;
  ASSERT public.before_user_created_caregiver_approval('{"user":{"is_anonymous":false,"email":"approved@example.invalid"}}') = '{}'::jsonb;
  ASSERT public.before_user_created_caregiver_approval('{"user":{"is_anonymous":false,"email":"unapproved@example.invalid"}}') -> 'error' IS NOT NULL;
  ASSERT public.before_user_created_caregiver_approval('{"user":{"email":"approved@example.invalid"}}') -> 'error' IS NOT NULL;
  PERFORM pg_catalog.set_config('request.jwt.claims', pg_catalog.jsonb_build_object('sub',approved,'is_anonymous',false)::text, true);
  PERFORM pg_catalog.set_config('role','authenticated',true);
  ASSERT public.is_approved_caregiver();
  ASSERT (SELECT count(*) = 1 FROM public.profiles WHERE id = profile_id);
  PERFORM pg_catalog.set_config('request.jwt.claims', pg_catalog.jsonb_build_object('sub',unapproved,'is_anonymous',false)::text, true);
  ASSERT NOT public.is_approved_caregiver();
  ASSERT (SELECT count(*) = 0 FROM public.profiles WHERE id = profile_id);
  PERFORM pg_catalog.set_config('request.jwt.claims', pg_catalog.jsonb_build_object('sub',companion,'is_anonymous',true)::text, true);
  ASSERT NOT public.is_approved_caregiver();
  ASSERT (SELECT count(*) = 1 FROM public.profiles WHERE id = profile_id);
  PERFORM pg_catalog.set_config('role','postgres',true);
  UPDATE auth.users SET is_anonymous = false, email = 'converted@example.invalid', email_confirmed_at = now() WHERE id = companion;
  PERFORM pg_catalog.set_config('request.jwt.claims', pg_catalog.jsonb_build_object('sub',companion,'is_anonymous',false)::text, true);
  PERFORM pg_catalog.set_config('role','authenticated',true);
  ASSERT NOT public.is_approved_caregiver();
  PERFORM pg_catalog.set_config('role','postgres',true);
  UPDATE private.approved_caregivers SET enabled = false WHERE auth_user_id = approved;
  PERFORM pg_catalog.set_config('request.jwt.claims', pg_catalog.jsonb_build_object('sub',approved,'is_anonymous',false)::text, true);
  PERFORM pg_catalog.set_config('role','authenticated',true);
  ASSERT NOT public.is_approved_caregiver();
  ASSERT (SELECT count(*) = 0 FROM public.profiles WHERE id = profile_id);
  PERFORM pg_catalog.set_config('role','postgres',true);
END;
$test$;
ROLLBACK;
