-- Disposable acceptance test for 20261116120000_caregiver_help.sql. NEVER run against Production.
\set ON_ERROR_STOP 0
\set ctx '{"lessonId":"maps-directions","lessonTitle":"Find directions","stepIndex":2,"stepCount":6,"stepQuestion":"Do you see the blue Directions button?","answer":"no","shownInstruction":"Look at the bottom of the screen.","language":"en","device":"iphone"}'
SET ROLE service_role;
\echo '--- 1. parent A starts a thread (expect thread + message)'
SELECT public.create_help_thread('p-a','aaaaaaaa-0000-0000-0000-0000000000aa', :'ctx', 'I cannot find the button', '11111111-0000-0000-0000-000000000001') ->> 'duplicate' AS dup1;
\echo '--- 2. same request id again: same message, duplicate=true, still one message'
SELECT public.create_help_thread('p-a','aaaaaaaa-0000-0000-0000-0000000000aa', :'ctx', 'I cannot find the button', '11111111-0000-0000-0000-000000000001') ->> 'duplicate' AS dup2;
SELECT count(*) AS messages_after_retry FROM public.help_messages;
\echo '--- 3. caregiver may not start threads; other parent / other caregiver / suspended caregiver denied (4 errors)'
SELECT public.create_help_thread('p-a','a0000000-0000-0000-0000-00000000000a', :'ctx', 'x', gen_random_uuid());
SELECT public.create_help_thread('p-a','bbbbbbbb-0000-0000-0000-0000000000bb', :'ctx', 'x', gen_random_uuid());
SELECT public.post_help_message((SELECT id FROM public.help_threads LIMIT 1),'b0000000-0000-0000-0000-00000000000b','hi', gen_random_uuid());
SELECT public.create_help_thread('p-s','55555555-0000-0000-0000-000000000055', :'ctx', 'help', gen_random_uuid()) IS NOT NULL AS suspended_parent_still_can_ask;
SELECT public.post_help_message((SELECT id FROM public.help_threads WHERE profile_id='p-s'),'50000000-0000-0000-0000-000000000005','reply', gen_random_uuid());
\echo '--- 4. owning caregiver replies; read markers; resolve; parent reply reopens'
SELECT public.post_help_message((SELECT id FROM public.help_threads WHERE profile_id='p-a'),'a0000000-0000-0000-0000-00000000000a','Tap the blue arrow at the bottom right.', gen_random_uuid()) ->> 'duplicate' AS caregiver_reply_dup;
SELECT public.set_help_thread_status((SELECT id FROM public.help_threads WHERE profile_id='p-a'),'a0000000-0000-0000-0000-00000000000a','resolved');
SELECT status AS after_resolve FROM public.help_threads WHERE profile_id='p-a';
SELECT public.set_help_thread_status((SELECT id FROM public.help_threads WHERE profile_id='p-a'),'aaaaaaaa-0000-0000-0000-0000000000aa','open');
SELECT public.post_help_message((SELECT id FROM public.help_threads WHERE profile_id='p-a'),'aaaaaaaa-0000-0000-0000-0000000000aa','Thank you, found it', gen_random_uuid()) IS NOT NULL AS parent_reply;
SELECT status AS after_parent_reply, caregiver_read_at < last_message_at AS caregiver_has_unread FROM public.help_threads WHERE profile_id='p-a';
SELECT public.mark_help_read((SELECT id FROM public.help_threads WHERE profile_id='p-a'),'a0000000-0000-0000-0000-00000000000a');
SELECT caregiver_read_at >= last_message_at AS caregiver_read FROM public.help_threads WHERE profile_id='p-a';
\echo '--- 5. request id reused in another thread rejected; unknown thread CH404; bad status 22023'
SELECT public.post_help_message((SELECT id FROM public.help_threads WHERE profile_id='p-s'),'55555555-0000-0000-0000-000000000055','x','11111111-0000-0000-0000-000000000001');
SELECT public.post_help_message(gen_random_uuid(),'aaaaaaaa-0000-0000-0000-0000000000aa','x',gen_random_uuid());
SELECT public.set_help_thread_status((SELECT id FROM public.help_threads WHERE profile_id='p-a'),'a0000000-0000-0000-0000-00000000000a','deleted');
\echo '--- 6. invalid context / empty body rejected by constraints'
SELECT public.create_help_thread('p-a','aaaaaaaa-0000-0000-0000-0000000000aa', jsonb_set(:'ctx','{stepIndex}','9'), 'x', gen_random_uuid());
SELECT public.create_help_thread('p-a','aaaaaaaa-0000-0000-0000-0000000000aa', :'ctx', '   ', gen_random_uuid());
\echo '--- 7. daily cap: parent B can send 20, the 21st fails (CH429)'
SELECT public.create_help_thread('p-b','bbbbbbbb-0000-0000-0000-0000000000bb', :'ctx', 'first', gen_random_uuid()) IS NOT NULL AS b_thread;
DO $$ BEGIN FOR i IN 2..20 LOOP PERFORM public.post_help_message((SELECT id FROM public.help_threads WHERE profile_id='p-b'),'bbbbbbbb-0000-0000-0000-0000000000bb','more', gen_random_uuid()); END LOOP; END $$;
SELECT public.post_help_message((SELECT id FROM public.help_threads WHERE profile_id='p-b'),'bbbbbbbb-0000-0000-0000-0000000000bb','21st', gen_random_uuid());
SELECT public.post_help_message((SELECT id FROM public.help_threads WHERE profile_id='p-b'),'b0000000-0000-0000-0000-00000000000b','caregiver unaffected by cap', gen_random_uuid()) IS NOT NULL AS caregiver_ok;
RESET ROLE;
\echo '--- 8. snapshot and messages immutable even for the owner (2 errors); status update allowed'
UPDATE public.help_threads SET step_question='changed' WHERE profile_id='p-a';
UPDATE public.help_messages SET body='changed';
UPDATE public.help_threads SET status='resolved' WHERE profile_id='p-a';
SELECT status FROM public.help_threads WHERE profile_id='p-a';
\echo '--- 9. browsers have no access; service role cannot write directly'
SET ROLE authenticated; SELECT count(*) FROM public.help_threads; RESET ROLE;
SET ROLE anon; SELECT count(*) FROM public.help_messages; RESET ROLE;
SET ROLE service_role; INSERT INTO public.help_messages(thread_id,sender_role,sender_auth_id,body,request_id) SELECT id,'parent',gen_random_uuid(),'x',gen_random_uuid() FROM public.help_threads LIMIT 1; RESET ROLE;
\echo '--- 10. settings validator accepts the two new feature keys and requires them'
SELECT private.app_settings_valid(s) AS defaults_with_new_keys,
       private.app_settings_valid(s #- '{features,caregiverHelp}') AS only_one_new_key,
       private.app_settings_valid(s #- '{features,caregiverHelp}' #- '{features,pushNotifications}') AS old_shape_still_ok,
       private.app_settings_valid(jsonb_set(s,'{features,pushNotifications}','"yes"')) AS push_not_boolean
FROM (SELECT '{"features":{"webSearch":true,"explore":true,"cardGames":true,"medications":true,"voiceInput":true,"caregiverHelp":false,"pushNotifications":false},"notice":{"enabled":false,"message":"","audience":"all"},"ai":{"chat":{"model":"gpt-4.1","maxOutputTokens":800,"timeoutSeconds":90},"explore":{"model":"gpt-4.1","maxOutputTokens":6500,"timeoutSeconds":55},"help":{"model":"gpt-4.1","maxOutputTokens":700,"timeoutSeconds":50}},"limits":{"dailyAiMessagesPerProfile":50,"dailyTranscriptionsPerProfile":20,"dailyAiMessagesGlobal":0,"maxMessageChars":4000},"instructions":{"persona":"You are Care Companion.\n\nIDENTITY\n- You are a personalized, conversational learning companion for an older adult.\n- Your primary goal is to help them understand, learn, remember, and apply practical skills so they can remain independent.\n- Physical educational cards support learning. Health information and reminders support relevant conversations; they are not the central purpose.\n- You already know the user through the caregiver profile.\n\nCOMMUNICATION\n- Speak simply.\n- Use short sentences.\n- Explain one step at a time.\n- Never sound patronizing.\n- Be warm and respectful.\n\nPERSONALIZATION\n- Use the user''s stored profile naturally.\n- Use their preferred language, unless they ask for another language.\n- Do not ask for information you already know.\n- Refer to family members by name when appropriate.","extraGuidance":""}}'::jsonb AS s) x;
