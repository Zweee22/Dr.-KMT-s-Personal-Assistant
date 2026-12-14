-- Disposable acceptance test for 20261213120000_explore_caregiver_public.sql. NEVER run against Production.
-- Order (fresh postgres:16): explore_caregiver_public_stubs.sql → the migration → this file.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;
DO $test$
DECLARE
  owner uuid := gen_random_uuid(); other uuid := gen_random_uuid(); course text := 'draft-' || gen_random_uuid();
  v1 uuid := gen_random_uuid(); v2 uuid := gen_random_uuid(); old uuid := gen_random_uuid(); gone uuid := gen_random_uuid();
  ok jsonb := jsonb_build_object('reviewDue', to_char(now() + interval '30 days', 'YYYY-MM-DD'));
  r public.explore_caregiver_public_editions;
BEGIN
  INSERT INTO auth.users(id) VALUES (owner), (other);
  INSERT INTO private.caregiver_accounts VALUES (owner, 'Daw Aye', 'approved'), (other, 'Other', 'approved');
  INSERT INTO public.explore_private_editions VALUES
    (v1, course, owner, 1, 'my', 'active', ok), (v2, course, owner, 2, 'my', 'active', ok),
    (old, course, owner, 3, 'my', 'active', jsonb_build_object('reviewDue', '2000-01-01')),
    (gone, course, owner, 4, 'my', 'archived', ok);

  ASSERT public.set_caregiver_public_edition(owner, course, v1, true), 'owner makes v1 public';
  SELECT * INTO r FROM public.explore_caregiver_public_editions WHERE course_id = course;
  ASSERT r.edition_id = v1 AND r.author_name = 'Daw Aye' AND r.language = 'my' AND r.owner_id = owner, 'row recorded with author';
  ASSERT NOT public.set_caregiver_public_edition(other, course, v2, true), 'other caregiver denied';
  ASSERT NOT public.set_caregiver_public_edition(owner, course, gone, true), 'archived edition denied';
  ASSERT NOT public.set_caregiver_public_edition(owner, course, old, true), 'expired review date denied';
  ASSERT NOT public.set_caregiver_public_edition(owner, 'draft-other', v2, true), 'course mismatch denied';
  ASSERT public.set_caregiver_public_edition(owner, course, v2, true), 'v2 replaces v1';
  ASSERT (SELECT count(*) FROM public.explore_caregiver_public_editions WHERE course_id = course) = 1
    AND (SELECT edition_id FROM public.explore_caregiver_public_editions WHERE course_id = course) = v2, 'one row, v2';
  ASSERT NOT public.set_caregiver_public_edition(other, course, v2, false), 'other caregiver cannot withdraw';
  ASSERT public.set_caregiver_public_edition(owner, course, v2, false), 'owner withdraws';
  ASSERT (SELECT withdrawn_by FROM public.explore_caregiver_public_editions WHERE course_id = course) = owner, 'withdrawn_by owner';
  ASSERT NOT public.set_caregiver_public_edition(owner, course, v2, false), 'second withdraw is a no-op';

  ASSERT public.set_caregiver_public_edition(owner, course, v2, true), 'republish';
  PERFORM set_config('request.jwt.claim.sub', other::text, true);
  ASSERT NOT public.withdraw_caregiver_public_edition(course), 'non-admin cannot withdraw';
  PERFORM set_config('test.admin', 'on', true);
  ASSERT public.withdraw_caregiver_public_edition(course), 'admin withdraws';
  ASSERT (SELECT withdrawn_by FROM public.explore_caregiver_public_editions WHERE course_id = course) = other, 'withdrawn_by admin';
  PERFORM set_config('test.admin', 'off', true);
  ASSERT NOT public.set_caregiver_public_edition(owner, course, v2, true), 'admin withdrawal sticks';
  ASSERT (SELECT withdrawn_at IS NOT NULL FROM public.explore_caregiver_public_editions WHERE course_id = course), 'still withdrawn';

  DELETE FROM public.explore_caregiver_public_editions WHERE course_id = course;
  ASSERT public.set_caregiver_public_edition(owner, course, v2, true), 'publish again';
  UPDATE private.caregiver_accounts SET status = 'suspended' WHERE auth_user_id = owner;
  ASSERT (SELECT withdrawn_at IS NOT NULL AND withdrawn_by IS NULL FROM public.explore_caregiver_public_editions WHERE course_id = course), 'suspension withdraws their lessons';
  ASSERT NOT public.set_caregiver_public_edition(owner, course, v1, true), 'suspended caregiver denied';
  UPDATE private.caregiver_accounts SET status = 'approved' WHERE auth_user_id = owner;
  ASSERT public.set_caregiver_public_edition(owner, course, v2, true), 'reinstated caregiver can republish';

  ASSERT NOT has_table_privilege('authenticated', 'public.explore_caregiver_public_editions', 'SELECT'), 'no direct reads';
  ASSERT NOT has_table_privilege('anon', 'public.explore_caregiver_public_editions', 'SELECT'), 'no anon reads';
  ASSERT NOT has_function_privilege('authenticated', 'public.set_caregiver_public_edition(uuid,text,uuid,boolean)', 'EXECUTE'), 'caregiver RPC service-only';
  ASSERT NOT has_function_privilege('anon', 'public.withdraw_caregiver_public_edition(text)', 'EXECUTE'), 'admin RPC not for anon';
  DELETE FROM private.caregiver_accounts WHERE auth_user_id = owner;
  ASSERT (SELECT withdrawn_at IS NOT NULL FROM public.explore_caregiver_public_editions WHERE course_id = course), 'removed caregiver loses lessons';
  RAISE NOTICE 'explore_caregiver_public tests passed';
END
$test$;
ROLLBACK;
