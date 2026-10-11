BEGIN;

-- Dose slots: multiple daily times create multiple schedules in one transaction.
CREATE TABLE public.medication_schedules (
  id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  profile_id text NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  creation_request_id uuid NOT NULL,
  dose_index smallint NOT NULL CHECK (dose_index BETWEEN 1 AND 8),
  creation_payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  UNIQUE (id, profile_id),
  UNIQUE (profile_id, creation_request_id, dose_index)
);
CREATE TABLE public.medication_schedule_versions (
  id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  schedule_id uuid NOT NULL,
  profile_id text NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  medication_name text NOT NULL CHECK (pg_catalog.length(pg_catalog.btrim(medication_name)) BETWEEN 1 AND 200),
  instructions text NOT NULL DEFAULT '' CHECK (pg_catalog.length(instructions) <= 2000),
  local_time time without time zone NOT NULL CHECK (local_time < time '24:00' AND EXTRACT(SECOND FROM local_time) = 0),
  weekdays smallint[] NOT NULL CHECK (
    cardinality(weekdays) BETWEEN 1 AND 7 AND array_ndims(weekdays) = 1
    AND array_position(weekdays, NULL) IS NULL
    AND weekdays <@ ARRAY[1,2,3,4,5,6,7]::smallint[]
  ),
  state text NOT NULL CHECK (state IN ('active','paused','archived')),
  dst_gap_policy text NOT NULL DEFAULT 'require_review' CHECK (dst_gap_policy = 'require_review'),
  timezone_snapshot text NOT NULL CHECK (public.is_valid_companion_timezone(timezone_snapshot)),
  effective_from timestamptz NOT NULL,
  effective_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  -- Half-open UTC intervals. A superseded pending version can be empty;
  -- its immutable contents remain available as configuration audit history.
  CHECK (effective_until IS NULL OR effective_until >= effective_from),
  FOREIGN KEY (schedule_id, profile_id) REFERENCES public.medication_schedules(id, profile_id) ON DELETE RESTRICT,
  UNIQUE (schedule_id, version)
);
CREATE UNIQUE INDEX medication_one_open_version ON public.medication_schedule_versions(schedule_id) WHERE effective_until IS NULL;
CREATE INDEX medication_versions_by_profile ON public.medication_schedule_versions(profile_id, effective_from);
CREATE INDEX medication_schedules_by_profile ON public.medication_schedules(profile_id);

ALTER TABLE public.medication_schedules OWNER TO postgres;
ALTER TABLE public.medication_schedule_versions OWNER TO postgres;
ALTER TABLE public.medication_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medication_schedule_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.medication_schedules, public.medication_schedule_versions
  FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin;
GRANT SELECT (id, profile_id, created_at) ON public.medication_schedules TO authenticated;
GRANT SELECT ON public.medication_schedule_versions TO authenticated;
GRANT SELECT ON public.medication_schedules, public.medication_schedule_versions TO service_role;
CREATE POLICY medication_schedules_caregiver_read ON public.medication_schedules FOR SELECT TO authenticated
USING ((SELECT public.is_approved_caregiver()) AND EXISTS (
  SELECT 1 FROM public.profiles p WHERE p.id = profile_id AND p.caregiver_id = (SELECT auth.uid())
));
CREATE POLICY medication_versions_caregiver_read ON public.medication_schedule_versions FOR SELECT TO authenticated
USING ((SELECT public.is_approved_caregiver()) AND EXISTS (
  SELECT 1 FROM public.profiles p WHERE p.id = profile_id AND p.caregiver_id = (SELECT auth.uid())
));

-- Internal lock/authorization primitive: no application-role execution.
CREATE FUNCTION private.lock_medication_caregiver(p_profile_id text, p_actor uuid)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $fn$
DECLARE zone text;
BEGIN
  SELECT p.timezone INTO zone FROM public.profiles p
    WHERE p.id = p_profile_id AND p.caregiver_id = p_actor FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501'; END IF;
  PERFORM 1 FROM auth.users u WHERE u.id = p_actor AND u.is_anonymous IS FALSE
    AND u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL
    AND u.email IS NOT NULL AND pg_catalog.btrim(u.email) <> '' FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501'; END IF;
  PERFORM 1 FROM private.approved_caregivers a WHERE a.auth_user_id = p_actor AND a.enabled FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501'; END IF;
  RETURN zone;
END;
$fn$;
ALTER FUNCTION private.lock_medication_caregiver(text,uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.lock_medication_caregiver(text,uuid)
  FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin;

CREATE FUNCTION public.manage_caregiver_medication(p_profile_id text, p_actor uuid, p_input jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE
  zone text; action text; title text; directions text; days smallint[];
  times time[]; item jsonb; schedule uuid; request_id uuid; expected integer;
  latest public.medication_schedule_versions%ROWTYPE;
  boundary timestamptz; now_at timestamptz;
  normalized jsonb; result_ids uuid[] := '{}'; slot integer := 0;
BEGIN
  zone := private.lock_medication_caregiver(p_profile_id, p_actor);
  now_at := pg_catalog.clock_timestamp();
  IF pg_catalog.jsonb_typeof(p_input) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Invalid schedule' USING ERRCODE = '22023'; END IF;
  action := p_input ->> 'action';
  IF action IS NULL OR action NOT IN ('create','edit','pause','resume','archive') THEN
    RAISE EXCEPTION 'Invalid action' USING ERRCODE = '22023'; END IF;
  IF action IN ('create','edit') THEN
    IF pg_catalog.jsonb_typeof(p_input -> 'name') IS DISTINCT FROM 'string'
      OR pg_catalog.jsonb_typeof(p_input -> 'instructions') IS DISTINCT FROM 'string'
      OR pg_catalog.jsonb_typeof(p_input -> 'times') IS DISTINCT FROM 'array'
      OR pg_catalog.jsonb_typeof(p_input -> 'weekdays') IS DISTINCT FROM 'array' THEN
      RAISE EXCEPTION 'Invalid schedule' USING ERRCODE = '22023'; END IF;
    title := pg_catalog.btrim(p_input ->> 'name'); directions := pg_catalog.btrim(p_input ->> 'instructions');
    IF pg_catalog.length(title) NOT BETWEEN 1 AND 200 OR pg_catalog.length(directions) > 2000
      OR pg_catalog.jsonb_array_length(p_input -> 'times') NOT BETWEEN 1 AND 8
      OR pg_catalog.jsonb_array_length(p_input -> 'weekdays') NOT BETWEEN 1 AND 7 THEN
      RAISE EXCEPTION 'Invalid schedule' USING ERRCODE = '22023'; END IF;
    times := '{}';
    FOR item IN SELECT value FROM pg_catalog.jsonb_array_elements(p_input -> 'times') LOOP
      IF pg_catalog.jsonb_typeof(item) <> 'string' OR (item #>> '{}') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' THEN
        RAISE EXCEPTION 'Invalid time' USING ERRCODE = '22023'; END IF;
      times := pg_catalog.array_append(times, (item #>> '{}')::time);
    END LOOP;
    IF (SELECT count(DISTINCT t) FROM pg_catalog.unnest(times) t) <> cardinality(times) THEN
      RAISE EXCEPTION 'Duplicate time' USING ERRCODE = '22023'; END IF;
    SELECT pg_catalog.array_agg(t ORDER BY t) INTO times FROM pg_catalog.unnest(times) t;
    days := '{}';
    FOR item IN SELECT value FROM pg_catalog.jsonb_array_elements(p_input -> 'weekdays') LOOP
      IF pg_catalog.jsonb_typeof(item) <> 'number' OR (item #>> '{}') !~ '^[1-7]$' THEN
        RAISE EXCEPTION 'Invalid weekday' USING ERRCODE = '22023'; END IF;
      days := pg_catalog.array_append(days, (item #>> '{}')::smallint);
    END LOOP;
    IF (SELECT count(DISTINCT d) FROM pg_catalog.unnest(days) d) <> cardinality(days) THEN
      RAISE EXCEPTION 'Duplicate weekday' USING ERRCODE = '22023'; END IF;
    SELECT pg_catalog.array_agg(d ORDER BY d) INTO days FROM pg_catalog.unnest(days) d;
  END IF;
  boundary := (((now_at AT TIME ZONE zone)::date + 1)::timestamp AT TIME ZONE zone);
  IF action = 'create' THEN
    IF pg_catalog.jsonb_typeof(p_input -> 'requestId') IS DISTINCT FROM 'string'
      OR (p_input ->> 'requestId') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
      RAISE EXCEPTION 'Invalid request' USING ERRCODE = '22023'; END IF;
    request_id := (p_input ->> 'requestId')::uuid;
    normalized := pg_catalog.jsonb_build_object('name',title,'instructions',directions,'times',times,'weekdays',days);
    IF EXISTS (SELECT 1 FROM public.medication_schedules s WHERE s.profile_id = p_profile_id AND s.creation_request_id = request_id) THEN
      IF EXISTS (SELECT 1 FROM public.medication_schedules s WHERE s.profile_id = p_profile_id AND s.creation_request_id = request_id AND s.creation_payload <> normalized) THEN
        RAISE EXCEPTION 'Request conflict' USING ERRCODE = '40001'; END IF;
      SELECT pg_catalog.array_agg(s.id ORDER BY s.dose_index) INTO result_ids FROM public.medication_schedules s WHERE s.profile_id = p_profile_id AND s.creation_request_id = request_id;
      RETURN pg_catalog.jsonb_build_object('ids',result_ids);
    END IF;
    FOR slot IN 1..cardinality(times) LOOP
      INSERT INTO public.medication_schedules(profile_id,creation_request_id,dose_index,creation_payload)
        VALUES(p_profile_id,request_id,slot,normalized) RETURNING id INTO schedule;
      INSERT INTO public.medication_schedule_versions(schedule_id,profile_id,version,medication_name,instructions,local_time,weekdays,state,timezone_snapshot,effective_from)
        VALUES(schedule,p_profile_id,1,title,directions,times[slot],days,'active',zone,now_at);
      result_ids := pg_catalog.array_append(result_ids,schedule);
    END LOOP;
    RETURN pg_catalog.jsonb_build_object('ids',result_ids);
  END IF;
  IF pg_catalog.jsonb_typeof(p_input -> 'scheduleId') IS DISTINCT FROM 'string'
    OR (p_input ->> 'scheduleId') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    OR pg_catalog.jsonb_typeof(p_input -> 'expectedVersion') IS DISTINCT FROM 'number'
    OR (p_input ->> 'expectedVersion') !~ '^[1-9][0-9]{0,8}$' THEN
    RAISE EXCEPTION 'Invalid schedule' USING ERRCODE = '22023'; END IF;
  schedule := (p_input ->> 'scheduleId')::uuid; expected := (p_input ->> 'expectedVersion')::integer;
  SELECT v.* INTO latest FROM public.medication_schedule_versions v
    WHERE v.profile_id = p_profile_id AND v.schedule_id = schedule AND v.effective_until IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501'; END IF;
  IF latest.version <> expected OR latest.state = 'archived' THEN
    RAISE EXCEPTION 'Schedule changed' USING ERRCODE = '40001'; END IF;
  IF action = 'edit' AND cardinality(times) <> 1 THEN RAISE EXCEPTION 'Edit one dose slot' USING ERRCODE = '22023'; END IF;
  -- Never move a previously queued transition earlier, including after timezone changes.
  boundary := GREATEST(boundary, latest.effective_from);
  UPDATE public.medication_schedule_versions SET effective_until = boundary WHERE id = latest.id;
  INSERT INTO public.medication_schedule_versions(schedule_id,profile_id,version,medication_name,instructions,local_time,weekdays,state,timezone_snapshot,effective_from)
    VALUES(schedule,p_profile_id,latest.version+1,
      CASE WHEN action = 'edit' THEN title ELSE latest.medication_name END,
      CASE WHEN action = 'edit' THEN directions ELSE latest.instructions END,
      CASE WHEN action = 'edit' THEN times[1] ELSE latest.local_time END,
      CASE WHEN action = 'edit' THEN days ELSE latest.weekdays END,
      CASE action WHEN 'pause' THEN 'paused' WHEN 'resume' THEN 'active' WHEN 'archive' THEN 'archived' ELSE latest.state END,
      zone,boundary);
  RETURN pg_catalog.jsonb_build_object('ids',ARRAY[schedule],'effectiveAt',boundary);
END;
$fn$;
ALTER FUNCTION public.manage_caregiver_medication(text,uuid,jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.manage_caregiver_medication(text,uuid,jsonb) FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.manage_caregiver_medication(text,uuid,jsonb) TO service_role;

-- Replace the previous direct trusted timezone update with this atomic operation.
CREATE FUNCTION public.set_caregiver_profile_timezone(p_profile_id text, p_actor uuid, p_timezone text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE old_zone text; boundary timestamptz; v public.medication_schedule_versions%ROWTYPE;
BEGIN
  old_zone := private.lock_medication_caregiver(p_profile_id,p_actor);
  IF NOT public.is_valid_companion_timezone(p_timezone) THEN RAISE EXCEPTION 'Invalid timezone' USING ERRCODE = '22023'; END IF;
  IF old_zone = p_timezone THEN RETURN p_timezone; END IF;
  -- Effective boundary uses the OLD parent zone. Profile clock updates now;
  -- existing medication configurations retain their zone until this boundary.
  boundary := (((pg_catalog.clock_timestamp() AT TIME ZONE old_zone)::date+1)::timestamp AT TIME ZONE old_zone);
  FOR v IN SELECT * FROM public.medication_schedule_versions WHERE profile_id = p_profile_id AND effective_until IS NULL AND state <> 'archived' ORDER BY schedule_id FOR UPDATE LOOP
    UPDATE public.medication_schedule_versions SET effective_until = GREATEST(boundary,v.effective_from) WHERE id = v.id;
    INSERT INTO public.medication_schedule_versions(schedule_id,profile_id,version,medication_name,instructions,local_time,weekdays,state,timezone_snapshot,effective_from)
      VALUES(v.schedule_id,p_profile_id,v.version+1,v.medication_name,v.instructions,v.local_time,v.weekdays,v.state,p_timezone,GREATEST(boundary,v.effective_from));
  END LOOP;
  UPDATE public.profiles SET timezone = p_timezone WHERE id = p_profile_id AND caregiver_id = p_actor;
  RETURN p_timezone;
END;
$fn$;
ALTER FUNCTION public.set_caregiver_profile_timezone(text,uuid,text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.set_caregiver_profile_timezone(text,uuid,text) FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.set_caregiver_profile_timezone(text,uuid,text) TO service_role;
COMMENT ON TABLE public.medication_schedule_versions IS 'Configuration history only. Half-open UTC validity intervals preserve timezone snapshots. No occurrences, reminders or ingestion records.';
COMMIT;
