-- Disposable acceptance test for 20261114120000_app_settings.sql. NEVER run against Production.
-- How to run (Docker, throwaway database):
--   docker run -d --rm --name cc-settings-test -e POSTGRES_PASSWORD=test postgres:15-alpine
--   docker exec -i cc-settings-test psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/tests/app_settings_stubs.sql
--   docker exec -i cc-settings-test psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/migrations/20261114120000_app_settings.sql
--   docker exec -i cc-settings-test psql -U postgres -q < supabase/tests/app_settings.sql
--   docker stop cc-settings-test
-- Expected: section 1 shows only defaults_valid = t; every "ERROR" line is an intended rejection;
-- history shows versions 1–3; caregiver_visible_rows = 0; latest_card_games = true.
\set ON_ERROR_STOP 0
CREATE TEMP TABLE d AS SELECT $j${"features":{"webSearch":true,"explore":true,"cardGames":true,"medications":true,"voiceInput":true},"notice":{"enabled":false,"message":"","audience":"all"},"ai":{"chat":{"model":"gpt-4.1","maxOutputTokens":800,"timeoutSeconds":90},"explore":{"model":"gpt-4.1","maxOutputTokens":6500,"timeoutSeconds":55},"help":{"model":"gpt-4.1","maxOutputTokens":700,"timeoutSeconds":50}},"limits":{"dailyAiMessagesPerProfile":50,"dailyTranscriptionsPerProfile":20,"dailyAiMessagesGlobal":0,"maxMessageChars":4000},"instructions":{"persona":"You are Care Companion.\n\nIDENTITY\n- You are a personalized, conversational learning companion for an older adult.\n- Your primary goal is to help them understand, learn, remember, and apply practical skills so they can remain independent.\n- Physical educational cards support learning. Health information and reminders support relevant conversations; they are not the central purpose.\n- You already know the user through the caregiver profile.\n\nCOMMUNICATION\n- Speak simply.\n- Use short sentences.\n- Explain one step at a time.\n- Never sound patronizing.\n- Be warm and respectful.\n\nPERSONALIZATION\n- Use the user's stored profile naturally.\n- Use their preferred language, unless they ask for another language.\n- Do not ask for information you already know.\n- Refer to family members by name when appropriate.","extraGuidance":""}}$j$::jsonb AS s;
GRANT SELECT ON d TO authenticated, service_role;
\echo '--- 1. defaults valid; invalid variants rejected'
SELECT private.app_settings_valid(s) AS defaults_valid,
  private.app_settings_valid(jsonb_set(s,'{ai,chat,maxOutputTokens}','199')) AS tokens_199,
  private.app_settings_valid(jsonb_set(s,'{ai,chat,maxOutputTokens}','"800"')) AS tokens_string,
  private.app_settings_valid(jsonb_set(s,'{ai,chat,maxOutputTokens}','800.5')) AS tokens_fraction,
  private.app_settings_valid(jsonb_set(s,'{features,extra}','true')) AS unknown_key,
  private.app_settings_valid(s #- '{limits,maxMessageChars}') AS missing_key,
  private.app_settings_valid(jsonb_set(s,'{ai,chat,model}','"gpt-9"')) AS bad_model,
  private.app_settings_valid(jsonb_set(jsonb_set(s,'{notice,enabled}','true'),'{notice,message}','"  "')) AS notice_empty,
  private.app_settings_valid(jsonb_set(s,'{notice,enabled}','"yes"')) AS notice_enabled_string,
  private.app_settings_valid(jsonb_set(s,'{instructions,persona}','" "')) AS persona_blank,
  private.app_settings_valid('[]'::jsonb) AS array_doc
FROM d;
\echo '--- 2. empty table -> current_app_settings is NULL (app uses defaults)'
SET ROLE service_role; SELECT public.current_app_settings() IS NULL AS empty_is_null; RESET ROLE;
\echo '--- 3. non-admin caregiver cannot save (expect 42501)'
SET ROLE authenticated; SET request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
SELECT public.save_app_settings((SELECT s FROM d), 'try', 0);
RESET ROLE;
\echo '--- 4. anonymous (no JWT) cannot save'
SET ROLE authenticated; RESET request.jwt.claim.sub;
SELECT public.save_app_settings((SELECT s FROM d), 'try', 0);
RESET ROLE;
\echo '--- 5. admin saves v1, then v2; stale expected version rejected (40001)'
SET ROLE authenticated; SET request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
SELECT public.save_app_settings((SELECT s FROM d), 'First save', 0) AS v1;
SELECT public.save_app_settings((SELECT jsonb_set(s,'{features,cardGames}','false') FROM d), 'Games off', 1) AS v2;
SELECT public.save_app_settings((SELECT s FROM d), 'Stale editor', 1);
\echo '--- 6. invalid settings and blank note rejected (22023)'
SELECT public.save_app_settings((SELECT jsonb_set(s,'{limits,dailyAiMessagesPerProfile}','501') FROM d), 'Too high', 2);
SELECT public.save_app_settings((SELECT s FROM d), '   ', 2);
\echo '--- 7. restore v1 as v3; unknown restore source rejected'
SELECT public.save_app_settings((SELECT settings FROM public.app_settings_versions WHERE version=1), 'Restore version 1', 2, 1) AS v3;
SELECT public.save_app_settings((SELECT s FROM d), 'bad restore', 3, 99);
\echo '--- 8. admin can read history; direct insert/update/delete blocked'
SELECT version, note, created_by_email, restored_from, settings #>> '{features,cardGames}' AS card_games FROM public.app_settings_versions ORDER BY version;
INSERT INTO public.app_settings_versions(version, settings, note) VALUES (9, '{}', 'direct');
UPDATE public.app_settings_versions SET note='x' WHERE version=1;
DELETE FROM public.app_settings_versions WHERE version=1;
RESET ROLE;
\echo '--- 9. caregiver sees no history rows; anon has no access'
SET ROLE authenticated; SET request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
SELECT count(*) AS caregiver_visible_rows FROM public.app_settings_versions;
SELECT public.current_app_settings();
RESET ROLE; SET ROLE anon; SELECT count(*) FROM public.app_settings_versions; RESET ROLE;
\echo '--- 10. even the table owner cannot rewrite history'
UPDATE public.app_settings_versions SET note='x' WHERE version=1;
TRUNCATE public.app_settings_versions;
\echo '--- 11. service role reads latest (v3 = restored v1, games on)'
SET ROLE service_role; SELECT public.current_app_settings() #>> '{features,cardGames}' AS latest_card_games; RESET ROLE;
