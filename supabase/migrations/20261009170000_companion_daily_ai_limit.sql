BEGIN;

-- One bounded counter row per profile, shared by caregiver and Companion devices.
CREATE TABLE private.companion_daily_ai_usage (
  profile_id text PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  usage_day date NOT NULL,
  submissions integer NOT NULL CHECK (submissions BETWEEN 1 AND 50)
);
ALTER TABLE private.companion_daily_ai_usage OWNER TO postgres;
ALTER TABLE private.companion_daily_ai_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.companion_daily_ai_usage
  FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin;

CREATE FUNCTION public.admit_companion_ai_message(p_profile_id text, p_auth_user_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  today date := (pg_catalog.clock_timestamp() AT TIME ZONE 'UTC')::date;
  admitted boolean := false;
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

  INSERT INTO private.companion_daily_ai_usage AS usage (profile_id, usage_day, submissions)
  VALUES (p_profile_id, today, 1)
  ON CONFLICT (profile_id) DO UPDATE
    SET usage_day = today,
        submissions = CASE WHEN usage.usage_day = today THEN usage.submissions + 1 ELSE 1 END
    WHERE usage.usage_day < today OR (usage.usage_day = today AND usage.submissions < 50)
  RETURNING true INTO admitted;
  RETURN COALESCE(admitted, false);
END;
$function$;
ALTER FUNCTION public.admit_companion_ai_message(text, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.admit_companion_ai_message(text, uuid)
  FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.admit_companion_ai_message(text, uuid) TO service_role;
COMMENT ON TABLE private.companion_daily_ai_usage IS
  '50 admitted chat submissions per profile per UTC day; failures consume admission, no message content stored.';
COMMIT;
