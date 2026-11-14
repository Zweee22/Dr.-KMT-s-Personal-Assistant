-- Runtime application settings edited by administrators in /admin/settings.
-- Append-only versions: every save inserts a new row; restore = save an old document again.
-- No rows are seeded: with an empty table the application uses its built-in defaults
-- (lib/app-settings-schema.ts DEFAULT_APP_SETTINGS), and the first save becomes version 1.
-- Apply ONCE, after a fresh backup and explicit owner approval. Does not modify existing objects.
BEGIN;

CREATE TABLE public.app_settings_versions (
  version integer PRIMARY KEY CHECK (version >= 1),
  settings jsonb NOT NULL,
  note text NOT NULL CHECK (char_length(note) BETWEEN 1 AND 500),
  created_by uuid,
  created_by_email text,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  restored_from integer REFERENCES public.app_settings_versions(version)
);
ALTER TABLE public.app_settings_versions OWNER TO postgres;
ALTER TABLE public.app_settings_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_settings_versions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.app_settings_versions TO authenticated;
CREATE POLICY app_settings_versions_admin_read ON public.app_settings_versions
  FOR SELECT TO authenticated USING ((SELECT public.is_explore_admin()));

CREATE FUNCTION public.app_settings_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'Settings versions are immutable' USING ERRCODE = '42501';
END;
$$;
REVOKE ALL ON FUNCTION public.app_settings_immutable() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER app_settings_versions_immutable BEFORE UPDATE OR DELETE ON public.app_settings_versions
  FOR EACH ROW EXECUTE FUNCTION public.app_settings_immutable();
CREATE TRIGGER app_settings_versions_no_truncate BEFORE TRUNCATE ON public.app_settings_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.app_settings_immutable();

-- Structural validation mirroring validateAppSettings() (defence in depth).
CREATE FUNCTION private.settings_keys_exact(v jsonb, keys text[]) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT pg_catalog.jsonb_typeof(v) = 'object'
    AND (SELECT pg_catalog.array_agg(k ORDER BY k) FROM pg_catalog.jsonb_object_keys(v) AS k)
        = (SELECT pg_catalog.array_agg(k ORDER BY k) FROM pg_catalog.unnest(keys) AS k);
$$;
CREATE FUNCTION private.settings_int_between(v jsonb, lo integer, hi integer) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  -- CASE guarantees the cast only runs for JSON numbers (AND has no evaluation order).
  SELECT CASE WHEN pg_catalog.jsonb_typeof(v) = 'number'
    THEN (v #>> '{}')::numeric = pg_catalog.trunc((v #>> '{}')::numeric) AND (v #>> '{}')::numeric BETWEEN lo AND hi
    ELSE false END;
$$;
CREATE FUNCTION private.settings_text_max(v jsonb, max_length integer) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT COALESCE(pg_catalog.jsonb_typeof(v) = 'string' AND pg_catalog.char_length(v #>> '{}') <= max_length, false);
$$;
CREATE FUNCTION private.settings_ai_valid(v jsonb, tokens_lo integer, tokens_hi integer, timeout_lo integer, timeout_hi integer)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT COALESCE(private.settings_keys_exact(v, ARRAY['model','maxOutputTokens','timeoutSeconds'])
    AND (v ->> 'model') IN ('gpt-4.1', 'gpt-4.1-mini')
    AND private.settings_int_between(v -> 'maxOutputTokens', tokens_lo, tokens_hi)
    AND private.settings_int_between(v -> 'timeoutSeconds', timeout_lo, timeout_hi), false);
$$;
CREATE FUNCTION private.app_settings_valid(s jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT COALESCE(
    private.settings_keys_exact(s, ARRAY['features','notice','ai','limits','instructions'])
    AND private.settings_keys_exact(s -> 'features', ARRAY['webSearch','explore','cardGames','medications','voiceInput'])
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
ALTER FUNCTION private.settings_keys_exact(jsonb, text[]) OWNER TO postgres;
ALTER FUNCTION private.settings_int_between(jsonb, integer, integer) OWNER TO postgres;
ALTER FUNCTION private.settings_text_max(jsonb, integer) OWNER TO postgres;
ALTER FUNCTION private.settings_ai_valid(jsonb, integer, integer, integer, integer) OWNER TO postgres;
ALTER FUNCTION private.app_settings_valid(jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.settings_keys_exact(jsonb, text[]), private.settings_int_between(jsonb, integer, integer),
  private.settings_text_max(jsonb, integer), private.settings_ai_valid(jsonb, integer, integer, integer, integer),
  private.app_settings_valid(jsonb) FROM PUBLIC, anon, authenticated, service_role;

-- Administrators save a complete settings document. p_expected_version is the version the
-- editor started from (0 when none exist); a concurrent save makes this one fail (40001).
CREATE FUNCTION public.save_app_settings(p_settings jsonb, p_note text, p_expected_version integer, p_restored_from integer DEFAULT NULL)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor uuid := auth.uid();
  current_version integer;
  next_version integer;
  actor_email text;
BEGIN
  IF actor IS NULL OR NOT public.is_explore_admin() THEN
    RAISE EXCEPTION 'Administrator required' USING ERRCODE = '42501';
  END IF;
  IF p_note IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_note)) NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'A short note is required' USING ERRCODE = '22023';
  END IF;
  IF NOT private.app_settings_valid(p_settings) THEN
    RAISE EXCEPTION 'Invalid settings' USING ERRCODE = '22023';
  END IF;
  LOCK TABLE public.app_settings_versions IN SHARE ROW EXCLUSIVE MODE;
  SELECT COALESCE(pg_catalog.max(version), 0) INTO current_version FROM public.app_settings_versions;
  IF current_version IS DISTINCT FROM p_expected_version THEN
    RAISE EXCEPTION 'Settings changed; reload and try again' USING ERRCODE = '40001';
  END IF;
  IF p_restored_from IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.app_settings_versions WHERE version = p_restored_from) THEN
    RAISE EXCEPTION 'Unknown version' USING ERRCODE = '22023';
  END IF;
  SELECT email INTO actor_email FROM auth.users WHERE id = actor;
  next_version := current_version + 1;
  INSERT INTO public.app_settings_versions (version, settings, note, created_by, created_by_email, restored_from)
  VALUES (next_version, p_settings, pg_catalog.btrim(p_note), actor, actor_email, p_restored_from);
  RETURN next_version;
END;
$$;
ALTER FUNCTION public.save_app_settings(jsonb, text, integer, integer) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.save_app_settings(jsonb, text, integer, integer) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.save_app_settings(jsonb, text, integer, integer) TO authenticated;

-- Server-side read of the active settings (privileged server client only).
CREATE FUNCTION public.current_app_settings() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT settings FROM public.app_settings_versions ORDER BY version DESC LIMIT 1;
$$;
ALTER FUNCTION public.current_app_settings() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.current_app_settings() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.current_app_settings() TO service_role;

COMMENT ON TABLE public.app_settings_versions IS
  'Append-only administrator settings versions; latest row is active. Edited only through save_app_settings().';
COMMIT;
