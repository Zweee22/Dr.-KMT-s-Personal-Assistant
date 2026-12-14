BEGIN;
-- PREPARED ONLY. Requires separate owner approval before applying to the live project.
-- Lesson prompt settings: `lessonAuthoring` gains `scopeInstructions` and `safetyRules` (editable AI prompts, ≤ 8000
-- characters each) in place of `allowedTopics`, `blockedTopics` and `blockedReply`. The earlier block shape stays valid,
-- so any version saved with it can still be restored (the app fills the new keys from defaults).
-- Undo (as the migration owner, one transaction; first check no saved version contains `scopeInstructions`):
--   re-run the settings_lesson_authoring_valid definition from 20261214120000_ai_lesson_settings.sql.
DO $$ BEGIN
 IF current_user IN ('anon','authenticated','service_role','authenticator') THEN
  RAISE EXCEPTION 'Use the trusted migration owner';
 END IF;
END $$;

-- Same rules as validateAppSettings() (LESSON_AUTHORING_RANGES, AUTHORING_CATEGORIES).
CREATE OR REPLACE FUNCTION private.settings_lesson_authoring_valid(v jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT COALESCE(
    (
      (private.settings_keys_exact(v, ARRAY['dailyPerCaregiver','dailyGlobal','categories','scopeInstructions','safetyRules'])
       AND private.settings_text_max(v -> 'scopeInstructions', 8000)
       AND private.settings_text_max(v -> 'safetyRules', 8000))
      OR
      -- Shape saved by Release 12 (20261214120000_ai_lesson_settings.sql).
      (private.settings_keys_exact(v, ARRAY['dailyPerCaregiver','dailyGlobal','categories','allowedTopics','blockedTopics','blockedReply'])
       AND private.settings_text_max(v -> 'allowedTopics', 1000)
       AND private.settings_text_max(v -> 'blockedTopics', 1000)
       AND private.settings_text_max(v -> 'blockedReply', 300))
    )
    AND private.settings_int_between(v -> 'dailyPerCaregiver', 0, 100)
    -- At least 1: admit_explore_authoring requires a global limit of 1–10000.
    AND private.settings_int_between(v -> 'dailyGlobal', 1, 10000)
    AND private.settings_keys_exact(v -> 'categories', ARRAY['google-maps','google-translate','grab','uber','food-ordering','online-payments','hotel-booking','other'])
    AND CASE WHEN pg_catalog.jsonb_typeof(v -> 'categories') = 'object'
      THEN (SELECT pg_catalog.bool_and(pg_catalog.jsonb_typeof(value) = 'boolean') FROM pg_catalog.jsonb_each(v -> 'categories'))
      ELSE false END,
  false);
$$;

NOTIFY pgrst, 'reload schema';
COMMIT;
