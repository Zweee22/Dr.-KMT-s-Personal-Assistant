BEGIN;
-- PREPARED ONLY. Requires separate owner approval before applying to the live project.
-- AI lesson creation settings: the settings validator learns the optional `lessonAuthoring` block
-- (mirrors lib/app-settings-schema.ts). Every earlier document shape stays valid, so deployed admin pages keep saving.
-- Undo (as the migration owner, one transaction; first check no saved settings version contains `lessonAuthoring`,
-- or that version would stop being re-savable):
--   Re-run the app_settings_valid definition from 20261205120000_lesson_voice.sql, then
--   DROP FUNCTION private.settings_lesson_authoring_valid(jsonb);
DO $$ BEGIN
 IF current_user IN ('anon','authenticated','service_role','authenticator') THEN
  RAISE EXCEPTION 'Use the trusted migration owner';
 END IF;
END $$;

-- Same rules as validateAppSettings() (LESSON_AUTHORING_RANGES, AUTHORING_CATEGORIES).
CREATE FUNCTION private.settings_lesson_authoring_valid(v jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT COALESCE(
    private.settings_keys_exact(v, ARRAY['dailyPerCaregiver','dailyGlobal','categories','allowedTopics','blockedTopics','blockedReply'])
    AND private.settings_int_between(v -> 'dailyPerCaregiver', 0, 100)
    -- At least 1: admit_explore_authoring requires a global limit of 1–10000.
    AND private.settings_int_between(v -> 'dailyGlobal', 1, 10000)
    AND private.settings_keys_exact(v -> 'categories', ARRAY['google-maps','google-translate','grab','uber','food-ordering','online-payments','hotel-booking','other'])
    AND CASE WHEN pg_catalog.jsonb_typeof(v -> 'categories') = 'object'
      THEN (SELECT pg_catalog.bool_and(pg_catalog.jsonb_typeof(value) = 'boolean') FROM pg_catalog.jsonb_each(v -> 'categories'))
      ELSE false END
    AND private.settings_text_max(v -> 'allowedTopics', 1000)
    AND private.settings_text_max(v -> 'blockedTopics', 1000)
    AND private.settings_text_max(v -> 'blockedReply', 300),
  false);
$$;
ALTER FUNCTION private.settings_lesson_authoring_valid(jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.settings_lesson_authoring_valid(jsonb) FROM PUBLIC, anon, authenticated, service_role;

-- Body copied from the live definition (= 20261205120000_lesson_voice.sql); only the root-key check is new:
-- the five base keys are required and behavior, voice and lessonAuthoring are each optional.
CREATE OR REPLACE FUNCTION private.app_settings_valid(s jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT COALESCE(
    private.settings_keys_exact(s - 'behavior' - 'voice' - 'lessonAuthoring', ARRAY['features','notice','ai','limits','instructions'])
    AND (NOT s ? 'behavior' OR private.settings_behavior_valid(s -> 'behavior'))
    AND (NOT s ? 'voice' OR private.settings_voice_valid(s -> 'voice'))
    AND (NOT s ? 'lessonAuthoring' OR private.settings_lesson_authoring_valid(s -> 'lessonAuthoring'))
    AND (private.settings_keys_exact(s -> 'features', ARRAY['webSearch','explore','cardGames','medications','voiceInput','caregiverHelp','pushNotifications','lessonPhotos'])
         OR private.settings_keys_exact(s -> 'features', ARRAY['webSearch','explore','cardGames','medications','voiceInput','caregiverHelp','pushNotifications'])
         OR private.settings_keys_exact(s -> 'features', ARRAY['webSearch','explore','cardGames','medications','voiceInput']))
    AND (SELECT pg_catalog.bool_and(pg_catalog.jsonb_typeof(value) = 'boolean') FROM pg_catalog.jsonb_each(s -> 'features'))
    AND private.settings_keys_exact(s -> 'notice', ARRAY['enabled','message','audience'])
    AND pg_catalog.jsonb_typeof(s #> '{notice,enabled}') = 'boolean'
    AND private.settings_text_max(s #> '{notice,message}', 300)
    AND (s #>> '{notice,audience}') IN ('parents', 'caregivers', 'all')
    AND CASE WHEN (s #>> '{notice,enabled}') = 'true' THEN pg_catalog.btrim(COALESCE(s #>> '{notice,message}', '')) <> '' ELSE true END
    AND private.settings_keys_exact(s -> 'ai', ARRAY['chat','explore','help'])
    AND private.settings_ai_valid(s #> '{ai,chat}', 200, 2000, 15, 110)
    AND private.settings_ai_valid(s #> '{ai,explore}', 2000, 8000, 20, 55)
    AND private.settings_ai_valid(s #> '{ai,help}', 200, 1500, 15, 50)
    AND private.settings_keys_exact(s -> 'limits', ARRAY['dailyAiMessagesPerProfile','dailyTranscriptionsPerProfile','dailyAiMessagesGlobal','maxMessageChars'])
    AND private.settings_int_between(s #> '{limits,dailyAiMessagesPerProfile}', 0, 500)
    AND private.settings_int_between(s #> '{limits,dailyTranscriptionsPerProfile}', 0, 200)
    AND private.settings_int_between(s #> '{limits,dailyAiMessagesGlobal}', 0, 50000)
    AND private.settings_int_between(s #> '{limits,maxMessageChars}', 500, 8000)
    AND private.settings_keys_exact(s -> 'instructions', ARRAY['persona','extraGuidance'])
    AND private.settings_text_max(s #> '{instructions,persona}', 4000)
    AND pg_catalog.btrim(s #>> '{instructions,persona}') <> ''
    AND private.settings_text_max(s #> '{instructions,extraGuidance}', 4000),
  false);
$$;

NOTIFY pgrst, 'reload schema';
COMMIT;
