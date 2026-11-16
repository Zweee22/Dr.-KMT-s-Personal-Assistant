-- Stage 2 M2: Web Push subscriptions for help-message notifications.
-- One row per browser/device push endpoint. Parents are tied to their mapped profile;
-- caregivers to their own account. Server/RPC access only. Apply ONCE with owner approval.
BEGIN;

CREATE TABLE public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid NOT NULL,
  role text NOT NULL CHECK (role IN ('parent', 'caregiver')),
  profile_id text REFERENCES public.profiles(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE CHECK (char_length(endpoint) BETWEEN 20 AND 2048 AND endpoint LIKE 'https://%'),
  p256dh text NOT NULL CHECK (char_length(p256dh) BETWEEN 80 AND 100),
  auth text NOT NULL CHECK (char_length(auth) BETWEEN 16 AND 32),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  last_success_at timestamptz,
  failure_count integer NOT NULL DEFAULT 0 CHECK (failure_count >= 0),
  CHECK ((role = 'parent') = (profile_id IS NOT NULL))
);
CREATE INDEX push_subscriptions_user ON public.push_subscriptions (auth_user_id);
CREATE INDEX push_subscriptions_profile ON public.push_subscriptions (profile_id) WHERE profile_id IS NOT NULL;
ALTER TABLE public.push_subscriptions OWNER TO postgres;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_subscriptions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.push_subscriptions TO service_role;

-- Save (or move) a subscription for the verified actor. A parent must be the current mapped
-- identity of the profile; a caregiver must be confirmed and approved.
CREATE FUNCTION public.save_push_subscription(p_auth_user_id uuid, p_role text, p_profile_id text, p_endpoint text, p_p256dh text, p_auth text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE saved uuid;
BEGIN
  IF p_role = 'parent' THEN
    IF private.lock_help_actor(p_profile_id, p_auth_user_id) <> 'parent' THEN
      RAISE EXCEPTION 'Push authorization failed.' USING ERRCODE = '42501';
    END IF;
  ELSIF p_role = 'caregiver' THEN
    IF p_profile_id IS NOT NULL OR NOT EXISTS (
      SELECT 1 FROM auth.users AS identity JOIN private.caregiver_accounts AS account ON account.auth_user_id = identity.id
      WHERE identity.id = p_auth_user_id AND identity.is_anonymous IS FALSE AND identity.deleted_at IS NULL
        AND identity.email_confirmed_at IS NOT NULL AND account.status = 'approved') THEN
      RAISE EXCEPTION 'Push authorization failed.' USING ERRCODE = '42501';
    END IF;
  ELSE
    RAISE EXCEPTION 'Invalid role.' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.push_subscriptions (auth_user_id, role, profile_id, endpoint, p256dh, auth)
  VALUES (p_auth_user_id, p_role, p_profile_id, p_endpoint, p_p256dh, p_auth)
  ON CONFLICT (endpoint) DO UPDATE
    SET auth_user_id = EXCLUDED.auth_user_id, role = EXCLUDED.role, profile_id = EXCLUDED.profile_id,
        p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, failure_count = 0
  RETURNING id INTO saved;
  RETURN saved;
END;
$$;

-- The owner of a subscription may remove it (turning notifications off on that device).
CREATE FUNCTION public.delete_push_subscription(p_auth_user_id uuid, p_endpoint text)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  WITH removed AS (DELETE FROM public.push_subscriptions WHERE endpoint = p_endpoint AND auth_user_id = p_auth_user_id RETURNING 1)
  SELECT EXISTS (SELECT 1 FROM removed);
$$;

-- Delivery bookkeeping by the server: success resets failures; gone endpoints are removed.
CREATE FUNCTION public.record_push_result(p_endpoint text, p_outcome text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF p_outcome = 'gone' THEN
    DELETE FROM public.push_subscriptions WHERE endpoint = p_endpoint;
  ELSIF p_outcome = 'ok' THEN
    UPDATE public.push_subscriptions SET last_success_at = pg_catalog.now(), failure_count = 0 WHERE endpoint = p_endpoint;
  ELSIF p_outcome = 'failed' THEN
    UPDATE public.push_subscriptions SET failure_count = failure_count + 1 WHERE endpoint = p_endpoint;
    DELETE FROM public.push_subscriptions WHERE endpoint = p_endpoint AND failure_count >= 10;
  ELSE
    RAISE EXCEPTION 'Invalid outcome.' USING ERRCODE = '22023';
  END IF;
END;
$$;

-- Delivery targets for one profile. A parent device only receives notifications while its
-- identity is still the profile's mapped identity (after logout / re-pair the old device is
-- skipped); a caregiver only while still the approved owner.
CREATE FUNCTION public.push_targets(p_profile_id text, p_role text)
RETURNS TABLE (endpoint text, p256dh text, auth text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT s.endpoint, s.p256dh, s.auth
  FROM public.push_subscriptions AS s
  JOIN public.profiles AS p ON p.id = p_profile_id
  WHERE (p_role = 'parent' AND s.role = 'parent' AND s.profile_id = p.id AND s.auth_user_id = p.end_user_auth_id)
     OR (p_role = 'caregiver' AND s.role = 'caregiver' AND s.auth_user_id = p.caregiver_id
         AND EXISTS (SELECT 1 FROM private.caregiver_accounts AS a WHERE a.auth_user_id = p.caregiver_id AND a.status = 'approved'))
  LIMIT 20;
$$;

ALTER FUNCTION public.save_push_subscription(uuid, text, text, text, text, text) OWNER TO postgres;
ALTER FUNCTION public.delete_push_subscription(uuid, text) OWNER TO postgres;
ALTER FUNCTION public.record_push_result(text, text) OWNER TO postgres;
ALTER FUNCTION public.push_targets(text, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.save_push_subscription(uuid, text, text, text, text, text), public.delete_push_subscription(uuid, text),
  public.record_push_result(text, text), public.push_targets(text, text)
  FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.save_push_subscription(uuid, text, text, text, text, text), public.delete_push_subscription(uuid, text),
  public.record_push_result(text, text), public.push_targets(text, text) TO service_role;

COMMENT ON TABLE public.push_subscriptions IS 'Web Push endpoints for help notifications. Server/RPC access only; payloads carry no personal content.';
COMMIT;
