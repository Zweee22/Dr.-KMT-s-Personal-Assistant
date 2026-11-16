-- Stage 2: "Ask my caregiver" help threads (parent ↔ owning caregiver), attached to a lesson step.
-- New objects only, plus the settings validator learns two new feature switches.
-- Writes go exclusively through service-role RPCs that re-check the actor inside SQL.
-- Apply ONCE with explicit owner approval.
BEGIN;

CREATE TABLE public.help_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  -- Frozen snapshot of what the parent saw; later lesson edits never change it.
  lesson_id text CHECK (lesson_id IS NULL OR char_length(lesson_id) <= 120),
  lesson_title text NOT NULL CHECK (char_length(lesson_title) BETWEEN 1 AND 300),
  step_index integer NOT NULL CHECK (step_index >= 0),
  step_count integer NOT NULL CHECK (step_count BETWEEN 1 AND 50 AND step_index < step_count),
  step_question text NOT NULL CHECK (char_length(step_question) BETWEEN 1 AND 1000),
  answer text CHECK (answer IN ('yes', 'no')),
  shown_instruction text CHECK (shown_instruction IS NULL OR char_length(shown_instruction) <= 4000),
  language text NOT NULL CHECK (language IN ('en', 'my')),
  device text NOT NULL CHECK (char_length(device) BETWEEN 1 AND 40),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  last_message_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  caregiver_read_at timestamptz,
  parent_read_at timestamptz
);
CREATE INDEX help_threads_profile_recent ON public.help_threads (profile_id, last_message_at DESC);

CREATE TABLE public.help_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES public.help_threads(id) ON DELETE CASCADE,
  sender_role text NOT NULL CHECK (sender_role IN ('parent', 'caregiver')),
  sender_auth_id uuid NOT NULL,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 1000),
  request_id uuid NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);
CREATE INDEX help_messages_thread_time ON public.help_messages (thread_id, created_at);

ALTER TABLE public.help_threads OWNER TO postgres;
ALTER TABLE public.help_messages OWNER TO postgres;
ALTER TABLE public.help_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.help_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.help_threads, public.help_messages FROM PUBLIC, anon, authenticated, service_role;
-- Server reads (after its own authorization) use the privileged client; no browser access at all.
GRANT SELECT ON public.help_threads, public.help_messages TO service_role;

-- Snapshot and messages are immutable (rows may still be deleted, e.g. by profile erasure).
CREATE FUNCTION private.help_thread_snapshot_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF (NEW.id, NEW.profile_id, NEW.lesson_id, NEW.lesson_title, NEW.step_index, NEW.step_count, NEW.step_question,
      NEW.answer, NEW.shown_instruction, NEW.language, NEW.device, NEW.created_at)
     IS DISTINCT FROM
     (OLD.id, OLD.profile_id, OLD.lesson_id, OLD.lesson_title, OLD.step_index, OLD.step_count, OLD.step_question,
      OLD.answer, OLD.shown_instruction, OLD.language, OLD.device, OLD.created_at) THEN
    RAISE EXCEPTION 'Help thread context is immutable' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER help_threads_snapshot_immutable BEFORE UPDATE ON public.help_threads
  FOR EACH ROW EXECUTE FUNCTION private.help_thread_snapshot_immutable();
CREATE FUNCTION private.help_message_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'Help messages are immutable' USING ERRCODE = '42501';
END;
$$;
CREATE TRIGGER help_messages_immutable BEFORE UPDATE ON public.help_messages
  FOR EACH ROW EXECUTE FUNCTION private.help_message_immutable();
ALTER FUNCTION private.help_thread_snapshot_immutable() OWNER TO postgres;
ALTER FUNCTION private.help_message_immutable() OWNER TO postgres;
REVOKE ALL ON FUNCTION private.help_thread_snapshot_immutable(), private.help_message_immutable() FROM PUBLIC, anon, authenticated, service_role;

-- Verifies the trusted server-supplied identity against the profile and locks the profile row
-- (same lock order as claim/release/revoke/admission). Returns 'parent' or 'caregiver'.
CREATE FUNCTION private.lock_help_actor(p_profile_id text, p_auth_user_id uuid) RETURNS text
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE actor_role text;
BEGIN
  SELECT CASE
           WHEN identity.is_anonymous IS TRUE AND profile.end_user_auth_id = identity.id THEN 'parent'
           WHEN identity.is_anonymous IS FALSE AND profile.caregiver_id = identity.id
                AND identity.email_confirmed_at IS NOT NULL
                AND EXISTS (SELECT 1 FROM private.caregiver_accounts AS account
                            WHERE account.auth_user_id = identity.id AND account.status = 'approved') THEN 'caregiver'
         END
  INTO actor_role
  FROM public.profiles AS profile
  JOIN auth.users AS identity ON identity.id = p_auth_user_id
  WHERE profile.id = p_profile_id AND identity.deleted_at IS NULL
  FOR UPDATE OF profile;
  IF actor_role IS NULL THEN
    RAISE EXCEPTION 'Help authorization failed.' USING ERRCODE = '42501';
  END IF;
  RETURN actor_role;
END;
$$;
ALTER FUNCTION private.lock_help_actor(text, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.lock_help_actor(text, uuid) FROM PUBLIC, anon, authenticated, service_role;

-- Inserts one message idempotently (request_id); enforces the parent daily cap.
CREATE FUNCTION private.insert_help_message(p_thread_id uuid, p_role text, p_auth_user_id uuid, p_body text, p_request_id uuid, p_profile_id text)
RETURNS jsonb LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  existing public.help_messages;
  inserted public.help_messages;
  today_start timestamptz := pg_catalog.date_trunc('day', pg_catalog.now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
BEGIN
  SELECT * INTO existing FROM public.help_messages WHERE request_id = p_request_id;
  IF FOUND THEN
    IF existing.thread_id <> p_thread_id OR existing.sender_auth_id <> p_auth_user_id THEN
      RAISE EXCEPTION 'Request id reused.' USING ERRCODE = '22023';
    END IF;
    RETURN pg_catalog.jsonb_build_object('thread_id', existing.thread_id, 'message_id', existing.id, 'created_at', existing.created_at, 'duplicate', true);
  END IF;
  IF p_role = 'parent' AND (
      SELECT pg_catalog.count(*) FROM public.help_messages AS m JOIN public.help_threads AS t ON t.id = m.thread_id
      WHERE t.profile_id = p_profile_id AND m.sender_role = 'parent' AND m.created_at >= today_start) >= 20 THEN
    RAISE EXCEPTION 'Daily help message limit reached.' USING ERRCODE = 'CH429';
  END IF;
  INSERT INTO public.help_messages (thread_id, sender_role, sender_auth_id, body, request_id)
  VALUES (p_thread_id, p_role, p_auth_user_id, pg_catalog.btrim(p_body), p_request_id)
  RETURNING * INTO inserted;
  UPDATE public.help_threads
  SET last_message_at = inserted.created_at,
      parent_read_at = CASE WHEN p_role = 'parent' THEN inserted.created_at ELSE parent_read_at END,
      caregiver_read_at = CASE WHEN p_role = 'caregiver' THEN inserted.created_at ELSE caregiver_read_at END,
      status = CASE WHEN p_role = 'parent' THEN 'open' ELSE status END
  WHERE id = p_thread_id;
  RETURN pg_catalog.jsonb_build_object('thread_id', inserted.thread_id, 'message_id', inserted.id, 'created_at', inserted.created_at, 'duplicate', false);
END;
$$;
ALTER FUNCTION private.insert_help_message(uuid, text, uuid, text, uuid, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.insert_help_message(uuid, text, uuid, text, uuid, text) FROM PUBLIC, anon, authenticated, service_role;

-- Parent starts a thread at a lesson step. p_context is built by the server from the signed lesson.
CREATE FUNCTION public.create_help_thread(p_profile_id text, p_auth_user_id uuid, p_context jsonb, p_body text, p_request_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor_role text := private.lock_help_actor(p_profile_id, p_auth_user_id);
  existing uuid;
  new_thread uuid;
BEGIN
  IF actor_role <> 'parent' THEN
    RAISE EXCEPTION 'Only the parent can start a help request.' USING ERRCODE = '42501';
  END IF;
  SELECT thread_id INTO existing FROM public.help_messages WHERE request_id = p_request_id;
  IF FOUND THEN
    RETURN private.insert_help_message(existing, 'parent', p_auth_user_id, p_body, p_request_id, p_profile_id);
  END IF;
  INSERT INTO public.help_threads (profile_id, lesson_id, lesson_title, step_index, step_count, step_question, answer, shown_instruction, language, device)
  VALUES (
    p_profile_id,
    NULLIF(p_context ->> 'lessonId', ''),
    p_context ->> 'lessonTitle',
    (p_context ->> 'stepIndex')::integer,
    (p_context ->> 'stepCount')::integer,
    p_context ->> 'stepQuestion',
    NULLIF(p_context ->> 'answer', ''),
    NULLIF(p_context ->> 'shownInstruction', ''),
    p_context ->> 'language',
    COALESCE(NULLIF(p_context ->> 'device', ''), 'unknown')
  ) RETURNING id INTO new_thread;
  RETURN private.insert_help_message(new_thread, 'parent', p_auth_user_id, p_body, p_request_id, p_profile_id);
END;
$$;

-- Parent or owning caregiver replies in a thread of that profile.
CREATE FUNCTION public.post_help_message(p_thread_id uuid, p_auth_user_id uuid, p_body text, p_request_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  thread_profile text;
  actor_role text;
BEGIN
  SELECT profile_id INTO thread_profile FROM public.help_threads WHERE id = p_thread_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Help thread not found.' USING ERRCODE = 'CH404';
  END IF;
  actor_role := private.lock_help_actor(thread_profile, p_auth_user_id);
  RETURN private.insert_help_message(p_thread_id, actor_role, p_auth_user_id, p_body, p_request_id, thread_profile);
END;
$$;

CREATE FUNCTION public.mark_help_read(p_thread_id uuid, p_auth_user_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  thread_profile text;
  actor_role text;
BEGIN
  SELECT profile_id INTO thread_profile FROM public.help_threads WHERE id = p_thread_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Help thread not found.' USING ERRCODE = 'CH404';
  END IF;
  actor_role := private.lock_help_actor(thread_profile, p_auth_user_id);
  UPDATE public.help_threads
  SET parent_read_at = CASE WHEN actor_role = 'parent' THEN pg_catalog.now() ELSE parent_read_at END,
      caregiver_read_at = CASE WHEN actor_role = 'caregiver' THEN pg_catalog.now() ELSE caregiver_read_at END
  WHERE id = p_thread_id;
END;
$$;

CREATE FUNCTION public.set_help_thread_status(p_thread_id uuid, p_auth_user_id uuid, p_status text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  thread_profile text;
BEGIN
  IF p_status NOT IN ('open', 'resolved') THEN
    RAISE EXCEPTION 'Invalid status.' USING ERRCODE = '22023';
  END IF;
  SELECT profile_id INTO thread_profile FROM public.help_threads WHERE id = p_thread_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Help thread not found.' USING ERRCODE = 'CH404';
  END IF;
  IF private.lock_help_actor(thread_profile, p_auth_user_id) <> 'caregiver' THEN
    RAISE EXCEPTION 'Only the caregiver can change the status.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.help_threads SET status = p_status WHERE id = p_thread_id;
END;
$$;

ALTER FUNCTION public.create_help_thread(text, uuid, jsonb, text, uuid) OWNER TO postgres;
ALTER FUNCTION public.post_help_message(uuid, uuid, text, uuid) OWNER TO postgres;
ALTER FUNCTION public.mark_help_read(uuid, uuid) OWNER TO postgres;
ALTER FUNCTION public.set_help_thread_status(uuid, uuid, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.create_help_thread(text, uuid, jsonb, text, uuid), public.post_help_message(uuid, uuid, text, uuid),
  public.mark_help_read(uuid, uuid), public.set_help_thread_status(uuid, uuid, text)
  FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.create_help_thread(text, uuid, jsonb, text, uuid), public.post_help_message(uuid, uuid, text, uuid),
  public.mark_help_read(uuid, uuid), public.set_help_thread_status(uuid, uuid, text) TO service_role;

-- Settings validator: two new feature switches (caregiverHelp, pushNotifications).
CREATE OR REPLACE FUNCTION private.app_settings_valid(s jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT COALESCE(
    private.settings_keys_exact(s, ARRAY['features','notice','ai','limits','instructions'])
    -- Accept the new switches, and (for compatibility with the previously deployed admin page)
    -- also documents saved without them; the app fills missing switches with their defaults.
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

COMMENT ON TABLE public.help_threads IS 'Parent → owning caregiver help requests attached to a frozen lesson-step snapshot. Server/RPC access only.';
COMMENT ON TABLE public.help_messages IS 'Immutable help messages; request_id makes sends idempotent. Server/RPC access only.';
COMMIT;
