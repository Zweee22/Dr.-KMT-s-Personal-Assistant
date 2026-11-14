-- Disposable acceptance test for 20261114130000_configurable_usage_limits.sql. NEVER run against Production.
-- Order: usage_limits_stubs.sql → 20261009170000 → 20261009180000 → 20261114120000_app_settings → 20261114130000 → this file.
\set ON_ERROR_STOP 0
CREATE TEMP TABLE d AS SELECT $j${"features":{"webSearch":true,"explore":true,"cardGames":true,"medications":true,"voiceInput":true},"notice":{"enabled":false,"message":"","audience":"all"},"ai":{"chat":{"model":"gpt-4.1","maxOutputTokens":800,"timeoutSeconds":90},"explore":{"model":"gpt-4.1","maxOutputTokens":6500,"timeoutSeconds":55},"help":{"model":"gpt-4.1","maxOutputTokens":700,"timeoutSeconds":50}},"limits":{"dailyAiMessagesPerProfile":50,"dailyTranscriptionsPerProfile":20,"dailyAiMessagesGlobal":0,"maxMessageChars":4000},"instructions":{"persona":"You are Care Companion.\n\nIDENTITY\n- You are a personalized, conversational learning companion for an older adult.\n- Your primary goal is to help them understand, learn, remember, and apply practical skills so they can remain independent.\n- Physical educational cards support learning. Health information and reminders support relevant conversations; they are not the central purpose.\n- You already know the user through the caregiver profile.\n\nCOMMUNICATION\n- Speak simply.\n- Use short sentences.\n- Explain one step at a time.\n- Never sound patronizing.\n- Be warm and respectful.\n\nPERSONALIZATION\n- Use the user's stored profile naturally.\n- Use their preferred language, unless they ask for another language.\n- Do not ask for information you already know.\n- Refer to family members by name when appropriate.","extraGuidance":""}}$j$::jsonb AS s;
CREATE FUNCTION pg_temp.admit_n(profile text, uid uuid, n int, fn text DEFAULT 'ai') RETURNS int LANGUAGE plpgsql AS $$
DECLARE ok int := 0; BEGIN
  FOR i IN 1..n LOOP
    IF (CASE WHEN fn = 'ai' THEN public.admit_companion_ai_message(profile, uid) ELSE public.admit_companion_transcription(profile, uid) END) THEN ok := ok + 1; END IF;
  END LOOP; RETURN ok; END $$;
CREATE FUNCTION pg_temp.save(patch jsonb, note text) RETURNS int LANGUAGE plpgsql AS $$
DECLARE v int; BEGIN
  PERFORM set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  SELECT COALESCE(max(version),0) INTO v FROM public.app_settings_versions;
  RETURN public.save_app_settings(patch, note, v); END $$;
\echo '--- 1. no saved settings: default 50 per parent, 20 transcriptions (expect 50, 20)'
SELECT pg_temp.admit_n('p-a','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',55) AS ai_admitted_of_55,
       pg_temp.admit_n('p-a','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',25,'voice') AS voice_admitted_of_25;
\echo '--- 2. raise per-parent AI limit to 120 (above old max 50): p-b gets 120 of 130'
SELECT pg_temp.save(jsonb_set((SELECT s FROM d),'{limits,dailyAiMessagesPerProfile}','120'), 'Raise limit') AS saved_version;
SELECT pg_temp.admit_n('p-b','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',130) AS ai_admitted_of_130;
\echo '--- 3. pause AI (0): nothing admitted, but authorization still checked'
SELECT pg_temp.save(jsonb_set((SELECT s FROM d),'{limits,dailyAiMessagesPerProfile}','0'), 'Pause AI');
DELETE FROM private.companion_daily_ai_usage;
SELECT pg_temp.admit_n('p-a','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',3) AS admitted_when_paused;
SELECT public.admit_companion_ai_message('p-a','cccccccc-cccc-cccc-cccc-cccccccccccc') AS stranger_should_error;
\echo '--- 4. global cap 5 with per-parent 50: two parents share 5 in total (expect 3 + 2)'
SELECT pg_temp.save(jsonb_set(jsonb_set((SELECT s FROM d),'{limits,dailyAiMessagesGlobal}','5'),'{limits,dailyAiMessagesPerProfile}','50'), 'Global cap 5');
DELETE FROM private.companion_daily_ai_usage;
SELECT pg_temp.admit_n('p-a','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',3) AS parent_a, pg_temp.admit_n('p-b','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',4) AS parent_b;
SELECT submissions AS global_counter FROM private.companion_global_daily_ai_usage;
\echo '--- 5. caregiver (approved owner) still admitted; transcription limit 3'
SELECT pg_temp.save(jsonb_set((SELECT s FROM d),'{limits,dailyTranscriptionsPerProfile}','3'), 'Voice 3');
DELETE FROM private.companion_daily_ai_usage; DELETE FROM private.companion_daily_transcription_usage; DELETE FROM private.companion_global_daily_ai_usage;
SELECT public.admit_companion_ai_message('p-a','22222222-2222-2222-2222-222222222222') AS caregiver_admitted,
       pg_temp.admit_n('p-a','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',5,'voice') AS voice_admitted_of_5;
\echo '--- 6. grants unchanged (expect t, f, f)'
SELECT has_function_privilege('service_role','public.admit_companion_ai_message(text,uuid)','EXECUTE') AS service,
       has_function_privilege('authenticated','public.admit_companion_ai_message(text,uuid)','EXECUTE') AS authenticated,
       has_function_privilege('anon','public.admit_companion_transcription(text,uuid)','EXECUTE') AS anon;
