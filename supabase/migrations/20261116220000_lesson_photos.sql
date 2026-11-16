-- Stage 3 (photo part): caregiver reference photos inside Explore lesson steps.
-- 1) Caregivers decide per photo whether it may appear in lessons (default on).
-- 2) The settings validator learns the feature switch `features.lessonPhotos`; every earlier
--    document shape stays valid (deployed admin pages keep working).
-- Apply ONCE with explicit owner approval.
BEGIN;

ALTER TABLE public.reference_photos ADD COLUMN IF NOT EXISTS use_in_lessons boolean NOT NULL DEFAULT true;
COMMENT ON COLUMN public.reference_photos.use_in_lessons IS 'Caregiver choice: may this photo be shown in the parent''s Explore lesson steps.';

CREATE OR REPLACE FUNCTION private.app_settings_valid(s jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT COALESCE(
    (private.settings_keys_exact(s, ARRAY['features','notice','ai','limits','instructions'])
     OR (private.settings_keys_exact(s, ARRAY['features','notice','ai','limits','instructions','behavior'])
         AND private.settings_behavior_valid(s -> 'behavior')))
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
COMMIT;
