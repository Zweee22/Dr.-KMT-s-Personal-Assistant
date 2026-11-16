-- Disposable acceptance test for 20261116150000_push_subscriptions.sql. NEVER run against Production.
-- Order: caregiver_help_stubs.sql → 20261114120000_app_settings → 20261116120000_caregiver_help → 20261116150000_push_subscriptions → this file.
\set ON_ERROR_STOP 0
\set k 'BOKXCn2mUZ5BiXCS-RWGbmuB_LtW-ALRWlnrP_gXFbQHHAxRZQPOPzVbH7KeVa2-ce8VIkC5On4sntm_bT7DXy4'
\set a '90RqSO5_qCsimx87Yr4r9Q'
SET ROLE service_role;
\echo '--- 1. parent A, caregiver A, caregiver B save subscriptions (expect 3 ids)'
SELECT public.save_push_subscription('aaaaaaaa-0000-0000-0000-0000000000aa','parent','p-a','https://web.push.apple.com/parent-a',:'k',:'a') IS NOT NULL AS parent_a;
SELECT public.save_push_subscription('a0000000-0000-0000-0000-00000000000a','caregiver',NULL,'https://fcm.googleapis.com/carer-a',:'k',:'a') IS NOT NULL AS carer_a;
SELECT public.save_push_subscription('b0000000-0000-0000-0000-00000000000b','caregiver',NULL,'https://fcm.googleapis.com/carer-b',:'k',:'a') IS NOT NULL AS carer_b;
\echo '--- 2. denied: parent for another profile, suspended caregiver, caregiver with profile, bad role (4 errors)'
SELECT public.save_push_subscription('aaaaaaaa-0000-0000-0000-0000000000aa','parent','p-b','https://web.push.apple.com/x1',:'k',:'a');
SELECT public.save_push_subscription('50000000-0000-0000-0000-000000000005','caregiver',NULL,'https://fcm.googleapis.com/x2',:'k',:'a');
SELECT public.save_push_subscription('a0000000-0000-0000-0000-00000000000a','caregiver','p-a','https://fcm.googleapis.com/x3',:'k',:'a');
SELECT public.save_push_subscription('a0000000-0000-0000-0000-00000000000a','admin',NULL,'https://fcm.googleapis.com/x4',:'k',:'a');
\echo '--- 3. targets: p-a caregiver gets only carer A; p-a parent gets only parent A'
SELECT string_agg(endpoint, ',') AS caregiver_targets FROM public.push_targets('p-a','caregiver');
SELECT string_agg(endpoint, ',') AS parent_targets FROM public.push_targets('p-a','parent');
\echo '--- 4. after the parent identity is released (re-pair), the old device gets nothing'
RESET ROLE; UPDATE public.profiles SET end_user_auth_id = NULL WHERE id='p-a'; SET ROLE service_role;
SELECT count(*) AS parent_targets_after_release FROM public.push_targets('p-a','parent');
RESET ROLE; UPDATE public.profiles SET end_user_auth_id = 'aaaaaaaa-0000-0000-0000-0000000000aa' WHERE id='p-a'; SET ROLE service_role;
\echo '--- 5. suspended caregiver receives nothing even with an old subscription'
RESET ROLE; UPDATE private.caregiver_accounts SET status='suspended' WHERE auth_user_id='a0000000-0000-0000-0000-00000000000a'; SET ROLE service_role;
SELECT count(*) AS suspended_targets FROM public.push_targets('p-a','caregiver');
RESET ROLE; UPDATE private.caregiver_accounts SET status='approved' WHERE auth_user_id='a0000000-0000-0000-0000-00000000000a'; SET ROLE service_role;
\echo '--- 6. delivery bookkeeping: gone removes; 10 failures remove; only owner can delete'
SELECT public.record_push_result('https://fcm.googleapis.com/carer-b','gone');
SELECT count(*) AS carer_b_left FROM public.push_subscriptions WHERE endpoint LIKE '%carer-b';
DO $$ BEGIN FOR i IN 1..10 LOOP PERFORM public.record_push_result('https://web.push.apple.com/parent-a','failed'); END LOOP; END $$;
SELECT count(*) AS parent_a_left_after_10_failures FROM public.push_subscriptions WHERE endpoint LIKE '%parent-a';
SELECT public.delete_push_subscription('b0000000-0000-0000-0000-00000000000b','https://fcm.googleapis.com/carer-a') AS stranger_delete;
SELECT public.delete_push_subscription('a0000000-0000-0000-0000-00000000000a','https://fcm.googleapis.com/carer-a') AS owner_delete;
RESET ROLE;
\echo '--- 7. browsers have no access; service role cannot write directly'
SET ROLE authenticated; SELECT count(*) FROM public.push_subscriptions; RESET ROLE;
SET ROLE service_role; DELETE FROM public.push_subscriptions; RESET ROLE;
