-- Configurable daily usage limits (admin settings milestone 3).
-- Requires 20261114120000_app_settings.sql. Limits are read from current_app_settings():
--   limits.dailyAiMessagesPerProfile     (fallback 50; 0 = AI paused)
--   limits.dailyTranscriptionsPerProfile (fallback 20; 0 = voice paused)
--   limits.dailyAiMessagesGlobal         (fallback 0 = no overall cap)
-- Function signatures, grants and authorization checks are unchanged from
-- 20261009170000 / 20261009180000.
-- BEFORE APPLYING: compare the INSTALLED definitions of both functions with the
-- originals (pg_get_functiondef) — if they differ, reconcile first. Fresh backup and
-- explicit owner approval required. Apply once.
BEGIN;

-- Allow limits above the old fixed maximums (50 / 20); the upper bound now comes from settings.
DO $relax$
DECLARE c record;
BEGIN
  FOR c IN
    SELECT con.conrelid::regclass AS tbl, con.conname
    FROM pg_catalog.pg_constraint AS con
    WHERE con.contype = 'c'
      AND con.conrelid IN ('private.companion_daily_ai_usage'::regclass, 'private.companion_daily_transcription_usage'::regclass)
      AND pg_catalog.pg_get_constraintdef(con.oid) LIKE '%submissions%'
  LOOP
    EXECUTE pg_catalog.format('ALTER TABLE %s DROP CONSTRAINT %I', c.tbl, c.conname);
  END LOOP;
END;
$relax$;
ALTER TABLE private.companion_daily_ai_usage ADD CONSTRAINT companion_daily_ai_usage_submissions_positive CHECK (submissions >= 1);
ALTER TABLE private.companion_daily_transcription_usage ADD CONSTRAINT companion_daily_transcription_usage_submissions_positive CHECK (submissions >= 1);

-- One row per UTC day for the optional whole-app cap.
CREATE TABLE private.companion_global_daily_ai_usage (
  usage_day date PRIMARY KEY,
  submissions integer NOT NULL DEFAULT 0 CHECK (submissions >= 0)
);
ALTER TABLE private.companion_global_daily_ai_usage OWNER TO postgres;
ALTER TABLE private.companion_global_daily_ai_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.companion_global_daily_ai_usage
  FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin;

CREATE OR REPLACE FUNCTION public.admit_companion_ai_message(p_profile_id text, p_auth_user_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  today date := (pg_catalog.clock_timestamp() AT TIME ZONE 'UTC')::date;
  admitted boolean := false;
  settings jsonb := public.current_app_settings();
  profile_limit integer := COALESCE((settings #>> '{limits,dailyAiMessagesPerProfile}')::integer, 50);
  global_limit integer := COALESCE((settings #>> '{limits,dailyAiMessagesGlobal}')::integer, 0);
  global_used integer;
BEGIN
  -- Trusted server supplies its verified identity; independently recheck ownership
  -- or current anonymous mapping. Lock consistently with claim/release/revoke.
  PERFORM 1 FROM public.profiles AS profile
  JOIN auth.users AS identity ON identity.id = p_auth_user_id
  WHERE profile.id = p_profile_id AND identity.deleted_at IS NULL
    AND (
      (identity.is_anonymous IS TRUE AND profile.end_user_auth_id = identity.id)
      OR (identity.is_anonymous IS FALSE AND profile.caregiver_id = identity.id
        AND identity.email_confirmed_at IS NOT NULL
        AND EXISTS (SELECT 1 FROM private.approved_caregivers AS approval
                    WHERE approval.auth_user_id = identity.id AND approval.enabled))
    )
  FOR UPDATE OF profile;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'AI admission authorization failed.' USING ERRCODE = '42501';
  END IF;

  IF profile_limit <= 0 THEN
    RETURN false; -- AI paused by an administrator
  END IF;

  -- Whole-app cap: lock today's counter so concurrent requests cannot exceed it.
  IF global_limit > 0 THEN
    INSERT INTO private.companion_global_daily_ai_usage (usage_day, submissions) VALUES (today, 0)
    ON CONFLICT (usage_day) DO NOTHING;
    SELECT submissions INTO global_used FROM private.companion_global_daily_ai_usage
    WHERE usage_day = today FOR UPDATE;
    IF global_used >= global_limit THEN
      RETURN false;
    END IF;
  END IF;

  INSERT INTO private.companion_daily_ai_usage AS usage (profile_id, usage_day, submissions)
  VALUES (p_profile_id, today, 1)
  ON CONFLICT (profile_id) DO UPDATE
    SET usage_day = today,
        submissions = CASE WHEN usage.usage_day = today THEN usage.submissions + 1 ELSE 1 END
    WHERE usage.usage_day < today OR (usage.usage_day = today AND usage.submissions < profile_limit)
  RETURNING true INTO admitted;

  IF COALESCE(admitted, false) AND global_limit > 0 THEN
    UPDATE private.companion_global_daily_ai_usage SET submissions = submissions + 1 WHERE usage_day = today;
  END IF;
  RETURN COALESCE(admitted, false);
END;
$function$;

CREATE OR REPLACE FUNCTION public.admit_companion_transcription(p_profile_id text, p_auth_user_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  today date := (pg_catalog.clock_timestamp() AT TIME ZONE 'UTC')::date;
  admitted boolean := false;
  profile_limit integer := COALESCE((public.current_app_settings() #>> '{limits,dailyTranscriptionsPerProfile}')::integer, 20);
BEGIN
  -- Trusted server supplies its verified identity; independently recheck current anonymous mapping. Lock consistently with claim/release/revoke.
  PERFORM 1 FROM public.profiles AS profile
  JOIN auth.users AS identity ON identity.id = p_auth_user_id
  WHERE profile.id = p_profile_id AND identity.deleted_at IS NULL
    AND identity.is_anonymous IS TRUE AND profile.end_user_auth_id = identity.id
  FOR UPDATE OF profile;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transcription admission authorization failed.' USING ERRCODE = '42501';
  END IF;

  IF profile_limit <= 0 THEN
    RETURN false;
  END IF;

  INSERT INTO private.companion_daily_transcription_usage AS usage (profile_id, usage_day, submissions)
  VALUES (p_profile_id, today, 1)
  ON CONFLICT (profile_id) DO UPDATE
    SET usage_day = today,
        submissions = CASE WHEN usage.usage_day = today THEN usage.submissions + 1 ELSE 1 END
    WHERE usage.usage_day < today OR (usage.usage_day = today AND usage.submissions < profile_limit)
  RETURNING true INTO admitted;
  RETURN COALESCE(admitted, false);
END;
$function$;

-- CREATE OR REPLACE keeps owner and grants; restate them explicitly for clarity.
ALTER FUNCTION public.admit_companion_ai_message(text, uuid) OWNER TO postgres;
ALTER FUNCTION public.admit_companion_transcription(text, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.admit_companion_ai_message(text, uuid), public.admit_companion_transcription(text, uuid)
  FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.admit_companion_ai_message(text, uuid), public.admit_companion_transcription(text, uuid) TO service_role;

-- Marker the admin UI checks to unlock the daily-limit fields.
CREATE FUNCTION public.usage_limits_configurable() RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = '' AS $$ SELECT true $$;
ALTER FUNCTION public.usage_limits_configurable() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.usage_limits_configurable() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.usage_limits_configurable() TO authenticated;

COMMENT ON TABLE private.companion_daily_ai_usage IS
  'Admitted chat/Explore/Help submissions per profile per UTC day; limit from app settings (default 50). Failures consume admission; no content stored.';
COMMENT ON TABLE private.companion_daily_transcription_usage IS
  'Admitted transcription requests per profile per UTC day; limit from app settings (default 20). No recordings stored.';
COMMENT ON TABLE private.companion_global_daily_ai_usage IS
  'Whole-app admitted AI submissions per UTC day, enforced only when limits.dailyAiMessagesGlobal > 0.';
COMMIT;
