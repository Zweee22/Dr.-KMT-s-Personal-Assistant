-- AI behaviour & knowledge controls: the settings validator learns the optional `behavior`
-- section (chat + Explore AI Help: core rules, style, topics, knowledge sources).
-- Compatible with the admin pages already deployed: documents without `behavior` (and without
-- the Stage 2 feature switches) stay valid. Replaces one validator function only.
-- Apply ONCE with explicit owner approval.
BEGIN;

CREATE FUNCTION private.settings_style_valid(v jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT COALESCE(
    private.settings_keys_exact(v, ARRAY['readingLevel','answerLength','tone','emoji','languageRule'])
    AND (v ->> 'readingLevel') IN ('very-simple', 'simple', 'standard')
    AND (v ->> 'answerLength') IN ('very-short', 'short', 'medium')
    AND (v ->> 'tone') IN ('warm', 'encouraging', 'neutral')
    AND pg_catalog.jsonb_typeof(v -> 'emoji') = 'boolean'
    AND (v ->> 'languageRule') IN ('profile', 'match-user'),
  false);
$$;
CREATE FUNCTION private.settings_topics_valid(v jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT COALESCE(
    private.settings_keys_exact(v, ARRAY['focus','blocked','blockedReply'])
    AND private.settings_text_max(v -> 'focus', 1000)
    AND private.settings_text_max(v -> 'blocked', 1000)
    AND private.settings_text_max(v -> 'blockedReply', 300),
  false);
$$;
CREATE FUNCTION private.settings_rules_valid(v jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT COALESCE(private.settings_text_max(v, 8000) AND pg_catalog.btrim(v #>> '{}') <> '', false);
$$;
CREATE FUNCTION private.settings_behavior_valid(b jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT COALESCE(
    private.settings_keys_exact(b, ARRAY['chat','help'])
    -- chat
    AND private.settings_keys_exact(b -> 'chat', ARRAY['coreRules','style','topics','knowledge'])
    AND private.settings_rules_valid(b #> '{chat,coreRules}')
    AND private.settings_style_valid(b #> '{chat,style}')
    AND private.settings_topics_valid(b #> '{chat,topics}')
    AND private.settings_keys_exact(b #> '{chat,knowledge}', ARRAY['profile','health','contacts','home','memories','referencePhotos','learningCards','priority'])
    AND (SELECT pg_catalog.bool_and(pg_catalog.jsonb_typeof(value) = 'boolean') FROM pg_catalog.jsonb_each(b #> '{chat,knowledge}') WHERE key <> 'priority')
    AND (b #>> '{chat,knowledge,priority}') IN ('caregiver-system-ai', 'system-caregiver-ai')
    -- help
    AND private.settings_keys_exact(b -> 'help', ARRAY['persona','coreRules','extraGuidance','style','topics','knowledge'])
    AND private.settings_text_max(b #> '{help,persona}', 4000)
    AND pg_catalog.btrim(b #>> '{help,persona}') <> ''
    AND private.settings_rules_valid(b #> '{help,coreRules}')
    AND private.settings_text_max(b #> '{help,extraGuidance}', 4000)
    AND private.settings_style_valid(b #> '{help,style}')
    AND private.settings_topics_valid(b #> '{help,topics}')
    AND private.settings_keys_exact(b #> '{help,knowledge}', ARRAY['preferredName','homeInternet'])
    AND pg_catalog.jsonb_typeof(b #> '{help,knowledge,preferredName}') = 'boolean'
    AND pg_catalog.jsonb_typeof(b #> '{help,knowledge,homeInternet}') = 'boolean',
  false);
$$;

CREATE OR REPLACE FUNCTION private.app_settings_valid(s jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT COALESCE(
    (private.settings_keys_exact(s, ARRAY['features','notice','ai','limits','instructions'])
     OR (private.settings_keys_exact(s, ARRAY['features','notice','ai','limits','instructions','behavior'])
         AND private.settings_behavior_valid(s -> 'behavior')))
    AND (private.settings_keys_exact(s -> 'features', ARRAY['webSearch','explore','cardGames','medications','voiceInput','caregiverHelp','pushNotifications'])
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

ALTER FUNCTION private.settings_style_valid(jsonb) OWNER TO postgres;
ALTER FUNCTION private.settings_topics_valid(jsonb) OWNER TO postgres;
ALTER FUNCTION private.settings_rules_valid(jsonb) OWNER TO postgres;
ALTER FUNCTION private.settings_behavior_valid(jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.settings_style_valid(jsonb), private.settings_topics_valid(jsonb),
  private.settings_rules_valid(jsonb), private.settings_behavior_valid(jsonb) FROM PUBLIC, anon, authenticated, service_role;
COMMIT;
