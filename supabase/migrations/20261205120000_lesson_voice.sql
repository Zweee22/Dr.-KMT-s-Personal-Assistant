BEGIN;
-- PREPARED ONLY. Requires separate approval before applying to the existing project.
-- Lesson voice (OpenAI text-to-speech for the Explore lesson Listen button):
-- 1) The settings validator learns the optional `voice` block (mirrors lib/app-settings-schema.ts);
--    every earlier document shape stays valid, so deployed admin pages keep working.
-- 2) Usage log (no text, no audio) and a daily play counter, written only by the server (service_role).
-- 3) Private `lesson-voice` bucket for cached MP3s; browsers can never read or write it.
-- Undo (only before any clip/usage exists that you want to keep; as the migration owner, one transaction):
--   DELETE FROM storage.objects WHERE bucket_id='lesson-voice'; DELETE FROM storage.buckets WHERE id='lesson-voice';
--   DROP POLICY lesson_voice_anon_guard ON storage.objects; DROP POLICY lesson_voice_read_guard ON storage.objects;
--   DROP POLICY lesson_voice_insert_guard ON storage.objects; DROP POLICY lesson_voice_update_guard ON storage.objects;
--   DROP POLICY lesson_voice_delete_guard ON storage.objects;
--   DROP FUNCTION public.admit_lesson_voice(text,text,text,integer,integer,integer), public.finish_lesson_voice(bigint,numeric,numeric),
--     public.count_lesson_voice_play(), public.lesson_voice_month_summary();
--   DROP TABLE public.lesson_voice_usage, public.lesson_voice_daily_plays;
--   Re-run the app_settings_valid definition from 20261116220000_lesson_photos.sql (first check no saved
--   settings version contains `voice`, or that version would stop being re-savable), then
--   DROP FUNCTION private.settings_voice_valid(jsonb).
DO $$ BEGIN
 IF current_user IN ('anon','authenticated','service_role','authenticator') THEN
  RAISE EXCEPTION 'Use the trusted migration owner';
 END IF;
END $$;

-- Settings: voice block. Same rules as validateAppSettings() (VOICE_MODELS, VOICE_NAMES, VOICE_STYLES, VOICE_RANGES).
CREATE FUNCTION private.settings_voice_valid(v jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT COALESCE(
    private.settings_keys_exact(v, ARRAY['enabled','model','voice','style','customStyle','speed','dailyListensPerProfile','dailyListensGlobal'])
    AND pg_catalog.jsonb_typeof(v -> 'enabled') = 'boolean'
    AND pg_catalog.jsonb_typeof(v -> 'model') = 'string' AND (v ->> 'model') IN ('gpt-4o-mini-tts','tts-1','tts-1-hd')
    AND pg_catalog.jsonb_typeof(v -> 'voice') = 'string'
    AND (v ->> 'voice') IN ('alloy','ash','ballad','coral','echo','fable','nova','onyx','sage','shimmer','verse')
    AND pg_catalog.jsonb_typeof(v -> 'style') = 'string' AND (v ->> 'style') IN ('instructor','guide','narrator','custom')
    AND private.settings_text_max(v -> 'customStyle', 600)
    -- CASE: cast only JSON numbers (JSON has no NaN/Infinity). 0.75–1.25 on a 0.05 step, same tolerance as the TS check.
    AND CASE WHEN pg_catalog.jsonb_typeof(v -> 'speed') = 'number'
      THEN (v ->> 'speed')::numeric BETWEEN 0.75 AND 1.25
       AND pg_catalog.abs((v ->> 'speed')::numeric * 20 - pg_catalog.round((v ->> 'speed')::numeric * 20)) <= 0.000000001
      ELSE false END
    AND private.settings_int_between(v -> 'dailyListensPerProfile', 0, 500)
    AND private.settings_int_between(v -> 'dailyListensGlobal', 0, 20000),
  false);
$$;
ALTER FUNCTION private.settings_voice_valid(jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.settings_voice_valid(jsonb) FROM PUBLIC, anon, authenticated, service_role;

-- Body copied from the live definition (= 20261116220000_lesson_photos.sql); only the root keys and the voice check are new.
CREATE OR REPLACE FUNCTION private.app_settings_valid(s jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT COALESCE(
    (private.settings_keys_exact(s, ARRAY['features','notice','ai','limits','instructions'])
     OR private.settings_keys_exact(s, ARRAY['features','notice','ai','limits','instructions','voice'])
     OR (private.settings_keys_exact(s, ARRAY['features','notice','ai','limits','instructions','behavior'])
         AND private.settings_behavior_valid(s -> 'behavior'))
     OR (private.settings_keys_exact(s, ARRAY['features','notice','ai','limits','instructions','behavior','voice'])
         AND private.settings_behavior_valid(s -> 'behavior')))
    AND (NOT s ? 'voice' OR private.settings_voice_valid(s -> 'voice'))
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

-- Usage log: one row per generated clip (cache misses only). No text, no audio, no profile data beyond the actor reference.
CREATE TABLE public.lesson_voice_usage (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  usage_day date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  actor_kind text NOT NULL CHECK (actor_kind IN ('parent','caregiver','admin')),
  actor_ref text NOT NULL CHECK (char_length(actor_ref) <= 80),
  model text NOT NULL,
  chars integer NOT NULL CHECK (chars BETWEEN 1 AND 1500),
  seconds numeric CHECK (seconds >= 0),
  est_cost_usd numeric CHECK (est_cost_usd >= 0)
);
CREATE INDEX lesson_voice_usage_day_actor ON public.lesson_voice_usage (usage_day, actor_kind, actor_ref);
ALTER TABLE public.lesson_voice_usage OWNER TO postgres;
ALTER TABLE public.lesson_voice_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.lesson_voice_usage FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON SEQUENCE public.lesson_voice_usage_id_seq FROM PUBLIC, anon, authenticated, service_role;

-- Plays served from saved audio (cached hits only) per UTC day, for the admin summary.
CREATE TABLE public.lesson_voice_daily_plays (
  usage_day date PRIMARY KEY,
  plays integer NOT NULL DEFAULT 0
);
ALTER TABLE public.lesson_voice_daily_plays OWNER TO postgres;
ALTER TABLE public.lesson_voice_daily_plays ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.lesson_voice_daily_plays FROM PUBLIC, anon, authenticated, service_role;

-- Server admission: NULL when the actor's daily cap (or the global cap, if > 0) is reached; else logs the clip and returns its id.
-- Admin "Try" clips have their own per-actor cap and are left out of the global count, so they never use up the parents' cap.
CREATE FUNCTION public.admit_lesson_voice(p_kind text, p_ref text, p_model text, p_chars integer, p_per_actor integer, p_global integer)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  today date := (pg_catalog.now() AT TIME ZONE 'utc')::date;
  new_id bigint;
BEGIN
  -- Serialise admissions so concurrent requests cannot both pass the count.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('lesson_voice'));
  IF p_per_actor IS NULL OR (SELECT pg_catalog.count(*) FROM public.lesson_voice_usage
      WHERE usage_day = today AND actor_kind = p_kind AND actor_ref = p_ref) >= p_per_actor THEN
    RETURN NULL;
  END IF;
  IF p_global > 0 AND (SELECT pg_catalog.count(*) FROM public.lesson_voice_usage WHERE usage_day = today AND actor_kind <> 'admin') >= p_global THEN
    RETURN NULL;
  END IF;
  INSERT INTO public.lesson_voice_usage (usage_day, actor_kind, actor_ref, model, chars)
  VALUES (today, p_kind, p_ref, p_model, p_chars)
  RETURNING id INTO new_id;
  RETURN new_id;
END;
$$;

CREATE FUNCTION public.finish_lesson_voice(p_id bigint, p_seconds numeric, p_cost numeric)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  UPDATE public.lesson_voice_usage SET seconds = p_seconds, est_cost_usd = p_cost WHERE id = p_id AND seconds IS NULL;
$$;

CREATE FUNCTION public.count_lesson_voice_play()
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.lesson_voice_daily_plays AS d (usage_day, plays)
  VALUES ((pg_catalog.now() AT TIME ZONE 'utc')::date, 1)
  ON CONFLICT (usage_day) DO UPDATE SET plays = d.plays + 1;
$$;

-- Current UTC month: generated clips, their audio seconds and estimated cost, and plays from saved audio.
CREATE FUNCTION public.lesson_voice_month_summary()
RETURNS TABLE(clips bigint, seconds numeric, est_cost_usd numeric, plays bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH m AS (SELECT pg_catalog.date_trunc('month', pg_catalog.now() AT TIME ZONE 'utc')::date AS first_day)
  SELECT
    (SELECT pg_catalog.count(*) FROM public.lesson_voice_usage u, m WHERE u.usage_day >= m.first_day),
    (SELECT COALESCE(pg_catalog.sum(u.seconds), 0) FROM public.lesson_voice_usage u, m WHERE u.usage_day >= m.first_day),
    (SELECT COALESCE(pg_catalog.sum(u.est_cost_usd), 0) FROM public.lesson_voice_usage u, m WHERE u.usage_day >= m.first_day),
    (SELECT COALESCE(pg_catalog.sum(p.plays), 0)::bigint FROM public.lesson_voice_daily_plays p, m WHERE p.usage_day >= m.first_day);
$$;

ALTER FUNCTION public.admit_lesson_voice(text, text, text, integer, integer, integer) OWNER TO postgres;
ALTER FUNCTION public.finish_lesson_voice(bigint, numeric, numeric) OWNER TO postgres;
ALTER FUNCTION public.count_lesson_voice_play() OWNER TO postgres;
ALTER FUNCTION public.lesson_voice_month_summary() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.admit_lesson_voice(text, text, text, integer, integer, integer),
  public.finish_lesson_voice(bigint, numeric, numeric), public.count_lesson_voice_play(),
  public.lesson_voice_month_summary() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admit_lesson_voice(text, text, text, integer, integer, integer),
  public.finish_lesson_voice(bigint, numeric, numeric), public.count_lesson_voice_play(),
  public.lesson_voice_month_summary() TO service_role;

-- Private cached audio. Only the server (service_role) reads/writes; no client policies.
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('lesson-voice','lesson-voice',false,5242880,ARRAY['audio/mpeg']);
-- Restrictive guards keep unrelated broad Storage policies from exposing or mutating this bucket.
CREATE POLICY lesson_voice_anon_guard ON storage.objects AS RESTRICTIVE FOR ALL TO anon
 USING (bucket_id<>'lesson-voice') WITH CHECK (bucket_id<>'lesson-voice');
CREATE POLICY lesson_voice_read_guard ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated
 USING (bucket_id<>'lesson-voice');
CREATE POLICY lesson_voice_insert_guard ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
 WITH CHECK (bucket_id<>'lesson-voice');
CREATE POLICY lesson_voice_update_guard ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated
 USING (bucket_id<>'lesson-voice') WITH CHECK (bucket_id<>'lesson-voice');
CREATE POLICY lesson_voice_delete_guard ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated
 USING (bucket_id<>'lesson-voice');

COMMENT ON TABLE public.lesson_voice_usage IS 'One row per generated lesson-voice clip; no text or audio. Written only via admit/finish_lesson_voice().';
COMMENT ON TABLE public.lesson_voice_daily_plays IS 'Lesson-voice plays served from saved audio per UTC day (cached hits only). Written only via count_lesson_voice_play().';
COMMIT;

-- Read-only post-checks (expected: t, f, f, f, f, f, 5, f, t):
-- SELECT pg_catalog.has_function_privilege('service_role','public.admit_lesson_voice(text,text,text,integer,integer,integer)','EXECUTE'),
--        pg_catalog.has_function_privilege('authenticated','public.admit_lesson_voice(text,text,text,integer,integer,integer)','EXECUTE'),
--        (SELECT pg_catalog.bool_or(pg_catalog.has_function_privilege('anon', f, 'EXECUTE')) FROM pg_catalog.unnest(ARRAY[
--          'public.admit_lesson_voice(text,text,text,integer,integer,integer)','public.finish_lesson_voice(bigint,numeric,numeric)',
--          'public.count_lesson_voice_play()','public.lesson_voice_month_summary()']) AS f),
--        pg_catalog.has_table_privilege('authenticated','public.lesson_voice_usage','SELECT'),
--        pg_catalog.has_sequence_privilege('authenticated','public.lesson_voice_usage_id_seq','USAGE'),
--        pg_catalog.has_sequence_privilege('anon','public.lesson_voice_usage_id_seq','USAGE'),
--        (SELECT pg_catalog.count(*) FROM pg_catalog.pg_policies WHERE schemaname='storage' AND tablename='objects'
--          AND policyname LIKE 'lesson\_voice\_%\_guard' AND permissive='RESTRICTIVE'),
--        (SELECT public FROM storage.buckets WHERE id='lesson-voice'),
--        private.app_settings_valid((SELECT settings FROM public.app_settings_versions ORDER BY version DESC LIMIT 1));
