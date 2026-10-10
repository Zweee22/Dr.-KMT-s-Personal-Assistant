BEGIN;

-- Preserve any existing timezone column/values; unexpected incompatibilities
-- or invalid configured values abort this transaction instead of overwriting them.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS timezone text;
ALTER TABLE public.profiles ALTER COLUMN timezone SET DEFAULT 'Asia/Yangon';
UPDATE public.profiles SET timezone = 'Asia/Yangon' WHERE timezone IS NULL;

CREATE FUNCTION public.is_valid_companion_timezone(p_timezone text)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $function$
  SELECT p_timezone IS NOT NULL
    AND p_timezone ~ '^(UTC|[A-Za-z_]+(/[A-Za-z0-9_+.-]+)+)$'
    AND EXISTS (
      SELECT 1 FROM pg_catalog.pg_timezone_names AS zone WHERE zone.name = p_timezone
    );
$function$;
ALTER FUNCTION public.is_valid_companion_timezone(text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.is_valid_companion_timezone(text)
  FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.is_valid_companion_timezone(text)
  TO authenticated, service_role;

ALTER TABLE public.profiles ADD CONSTRAINT profiles_timezone_valid
  CHECK (public.is_valid_companion_timezone(timezone));
ALTER TABLE public.profiles ALTER COLUMN timezone SET NOT NULL;
-- Supports existing column-scoped profile SELECT grants; RLS still isolates rows.
GRANT SELECT (timezone) ON public.profiles TO authenticated;
COMMENT ON COLUMN public.profiles.timezone IS
  'Parent home IANA timezone for chat clock and future local schedules. Independent of UTC daily quotas.';
COMMIT;
