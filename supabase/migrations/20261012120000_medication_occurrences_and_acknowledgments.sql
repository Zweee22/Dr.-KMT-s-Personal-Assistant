BEGIN;

-- Bind occurrence provenance to the same dose slot/profile, not merely a valid UUID.
ALTER TABLE public.medication_schedule_versions ADD CONSTRAINT medication_version_occurrence_identity
  UNIQUE (id,schedule_id,profile_id);
CREATE TABLE public.medication_occurrences (
  id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  profile_id text NOT NULL,
  schedule_id uuid NOT NULL,
  schedule_version_id uuid NOT NULL,
  local_date date NOT NULL,
  local_time time NOT NULL CHECK (local_time < time '24:00' AND EXTRACT(SECOND FROM local_time) = 0),
  timezone_snapshot text NOT NULL CHECK (public.is_valid_companion_timezone(timezone_snapshot)),
  medication_name text NOT NULL,
  instructions text NOT NULL,
  scheduled_at timestamptz,
  requires_time_review boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  FOREIGN KEY (schedule_id,profile_id) REFERENCES public.medication_schedules(id,profile_id) ON DELETE RESTRICT,
  FOREIGN KEY (schedule_version_id,schedule_id,profile_id) REFERENCES public.medication_schedule_versions(id,schedule_id,profile_id) ON DELETE RESTRICT,
  UNIQUE (schedule_id,local_date), -- Deliberately NOT version + date: edits must not create another dose.
  CHECK (requires_time_review = (scheduled_at IS NULL))
);
CREATE INDEX medication_occurrences_by_day ON public.medication_occurrences(profile_id,local_date);
CREATE TABLE public.medication_acknowledgment_events (
  id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  occurrence_id uuid NOT NULL REFERENCES public.medication_occurrences(id) ON DELETE RESTRICT,
  revision integer NOT NULL CHECK (revision BETWEEN 1 AND 100),
  status text NOT NULL CHECK (status IN ('taken','not_yet','not_sure')),
  reported_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  actor_id uuid NOT NULL, -- Audit identifier only; never returned to browsers. No cascade on Auth deletion.
  request_id uuid NOT NULL UNIQUE,
  UNIQUE (occurrence_id,revision)
);
CREATE TABLE public.medication_time_resolution_events (
  id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  occurrence_id uuid NOT NULL UNIQUE REFERENCES public.medication_occurrences(id) ON DELETE RESTRICT,
  decision text NOT NULL CHECK (decision IN ('time','skip')),
  resolved_local_time time,
  resolved_scheduled_at timestamptz,
  reviewed_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  actor_id uuid NOT NULL,
  request_id uuid NOT NULL UNIQUE,
  CHECK ((decision = 'skip' AND resolved_local_time IS NULL AND resolved_scheduled_at IS NULL)
    OR (decision = 'time' AND resolved_local_time IS NOT NULL AND resolved_scheduled_at IS NOT NULL))
);
ALTER TABLE public.medication_occurrences OWNER TO postgres;
ALTER TABLE public.medication_acknowledgment_events OWNER TO postgres;
ALTER TABLE public.medication_time_resolution_events OWNER TO postgres;
ALTER TABLE public.medication_occurrences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medication_acknowledgment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medication_time_resolution_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.medication_occurrences,public.medication_acknowledgment_events,public.medication_time_resolution_events
  FROM PUBLIC,anon,authenticated,service_role,supabase_auth_admin;
GRANT SELECT ON public.medication_occurrences TO authenticated,service_role;
GRANT SELECT (id,occurrence_id,revision,status,reported_at) ON public.medication_acknowledgment_events TO authenticated;
GRANT SELECT (id,occurrence_id,decision,resolved_local_time,resolved_scheduled_at,reviewed_at) ON public.medication_time_resolution_events TO authenticated;
GRANT SELECT ON public.medication_acknowledgment_events,public.medication_time_resolution_events TO service_role;

CREATE FUNCTION public.can_read_medication_records(p_profile_id text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $fn$
  SELECT EXISTS (SELECT 1 FROM public.profiles p JOIN auth.users u ON u.id = (SELECT auth.uid())
    WHERE p.id = p_profile_id AND u.deleted_at IS NULL AND (
      (u.is_anonymous IS TRUE AND p.end_user_auth_id = u.id AND EXISTS (
        SELECT 1 FROM public.companion_access_codes c WHERE c.profile_id = p.id))
      OR (u.is_anonymous IS FALSE AND p.caregiver_id = u.id AND public.is_approved_caregiver())
    ));
$fn$;
ALTER FUNCTION public.can_read_medication_records(text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.can_read_medication_records(text) FROM PUBLIC,anon,authenticated,service_role,supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.can_read_medication_records(text) TO authenticated;
CREATE POLICY medication_occurrences_read ON public.medication_occurrences FOR SELECT TO authenticated
  USING (public.can_read_medication_records(profile_id));
CREATE POLICY medication_acknowledgments_read ON public.medication_acknowledgment_events FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.medication_occurrences o WHERE o.id = occurrence_id AND public.can_read_medication_records(o.profile_id)));
CREATE POLICY medication_time_resolutions_read ON public.medication_time_resolution_events FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.medication_occurrences o WHERE o.id = occurrence_id AND public.can_read_medication_records(o.profile_id)));

CREATE FUNCTION private.prevent_medication_record_changes()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $fn$
BEGIN RAISE EXCEPTION 'Medication records are append-only.' USING ERRCODE = '42501'; END;
$fn$;
ALTER FUNCTION private.prevent_medication_record_changes() OWNER TO postgres;
REVOKE ALL ON FUNCTION private.prevent_medication_record_changes() FROM PUBLIC,anon,authenticated,service_role,supabase_auth_admin;
CREATE TRIGGER medication_occurrences_immutable BEFORE UPDATE OR DELETE ON public.medication_occurrences
  FOR EACH ROW EXECUTE FUNCTION private.prevent_medication_record_changes();
CREATE TRIGGER medication_acknowledgments_append_only BEFORE UPDATE OR DELETE ON public.medication_acknowledgment_events
  FOR EACH ROW EXECUTE FUNCTION private.prevent_medication_record_changes();
CREATE TRIGGER medication_time_resolutions_append_only BEFORE UPDATE OR DELETE ON public.medication_time_resolution_events
  FOR EACH ROW EXECUTE FUNCTION private.prevent_medication_record_changes();

-- Minute-resolution modern IANA offsets, bounded to +/-16h. Exact round-trip
-- comparison detects gaps; MIN selects the first valid instant during overlaps.
-- Used only for the current 90-day query window, never arbitrary historical eras.
CREATE FUNCTION private.medication_first_instant(p_date date,p_time time,p_zone text)
RETURNS timestamptz LANGUAGE sql STABLE SET search_path = '' AS $fn$
  SELECT pg_catalog.min(instant) FROM pg_catalog.generate_series(
    ((p_date + p_time) AT TIME ZONE 'UTC') - interval '16 hours',
    ((p_date + p_time) AT TIME ZONE 'UTC') + interval '16 hours', interval '1 minute') instant
  WHERE instant AT TIME ZONE p_zone = p_date + p_time;
$fn$;
ALTER FUNCTION private.medication_first_instant(date,time,text) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.medication_first_instant(date,time,text) FROM PUBLIC,anon,authenticated,service_role,supabase_auth_admin;

CREATE FUNCTION private.lock_medication_reader(p_profile_id text,p_actor uuid,p_parent_only boolean DEFAULT false)
RETURNS text LANGUAGE plpgsql SET search_path = '' AS $fn$
DECLARE zone text;
BEGIN
  SELECT p.timezone INTO zone FROM public.profiles p JOIN auth.users u ON u.id = p_actor
    WHERE p.id = p_profile_id AND p.end_user_auth_id = p_actor AND u.is_anonymous IS TRUE
      AND u.deleted_at IS NULL AND EXISTS (SELECT 1 FROM public.companion_access_codes c WHERE c.profile_id = p.id)
    FOR UPDATE OF p;
  IF FOUND THEN
    PERFORM 1 FROM auth.users u WHERE u.id = p_actor AND u.is_anonymous IS TRUE AND u.deleted_at IS NULL FOR SHARE;
    IF FOUND THEN RETURN zone; END IF;
    RAISE EXCEPTION 'Parent session unavailable.' USING ERRCODE = '42501';
  END IF;
  IF p_parent_only THEN RAISE EXCEPTION 'Parent session unavailable.' USING ERRCODE = '42501'; END IF;
  RETURN private.lock_medication_caregiver(p_profile_id,p_actor);
END;
$fn$;
ALTER FUNCTION private.lock_medication_reader(text,uuid,boolean) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.lock_medication_reader(text,uuid,boolean) FROM PUBLIC,anon,authenticated,service_role,supabase_auth_admin;

CREATE FUNCTION public.get_medication_day(p_profile_id text,p_actor uuid,p_date date DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE zone text; today date; selected date; slot record; version_row public.medication_schedule_versions%ROWTYPE;
  candidate public.medication_schedule_versions%ROWTYPE; instant timestamptz; candidate_instant timestamptz;
  candidates integer; examined integer := 0; ambiguous integer := 0; records jsonb;
BEGIN
  zone := private.lock_medication_reader(p_profile_id,p_actor);
  today := (pg_catalog.clock_timestamp() AT TIME ZONE zone)::date;
  selected := COALESCE(p_date,today);
  IF selected < today - 89 OR selected > today THEN RAISE EXCEPTION 'Date outside history window.' USING ERRCODE = '22023'; END IF;
  -- Bound dose slots examined. Filter versions by broad UTC envelope before resolving times.
  FOR slot IN SELECT s.id FROM public.medication_schedules s WHERE s.profile_id = p_profile_id AND (
    EXISTS (SELECT 1 FROM public.medication_schedule_versions v WHERE v.schedule_id=s.id
      AND v.effective_from < ((selected+1)::timestamp AT TIME ZONE 'UTC') + interval '16 hours'
      AND (v.effective_until IS NULL OR v.effective_until > (selected::timestamp AT TIME ZONE 'UTC') - interval '16 hours'))
    OR EXISTS (SELECT 1 FROM public.medication_occurrences o WHERE o.schedule_id=s.id AND o.local_date=selected))
    ORDER BY s.id LIMIT 129 LOOP
    examined := examined + 1;
    IF examined > 128 THEN RAISE EXCEPTION 'Too many dose slots for one day.' USING ERRCODE = '54000'; END IF;
    IF EXISTS (SELECT 1 FROM public.medication_occurrences o WHERE o.schedule_id=slot.id AND o.local_date=selected) THEN CONTINUE; END IF;
    candidates := 0;
    FOR version_row IN SELECT * FROM public.medication_schedule_versions WHERE schedule_id=slot.id AND state='active'
      AND (effective_until IS NULL OR effective_until > effective_from)
      AND EXTRACT(ISODOW FROM selected)::smallint = ANY(weekdays)
      AND effective_from < ((selected+1)::timestamp AT TIME ZONE 'UTC') + interval '16 hours'
      AND (effective_until IS NULL OR effective_until > (selected::timestamp AT TIME ZONE 'UTC') - interval '16 hours') LOOP
      instant := private.medication_first_instant(selected,version_row.local_time,version_row.timezone_snapshot);
      -- A normalized instant is ONLY a validity probe for a gap; never stored as a dose time.
      IF COALESCE(instant,(selected+version_row.local_time) AT TIME ZONE version_row.timezone_snapshot) >= version_row.effective_from
        AND (version_row.effective_until IS NULL OR COALESCE(instant,(selected+version_row.local_time) AT TIME ZONE version_row.timezone_snapshot) < version_row.effective_until) THEN
        candidates := candidates + 1; candidate := version_row; candidate_instant := instant;
      END IF;
    END LOOP;
    IF candidates > 1 THEN ambiguous := ambiguous + 1; CONTINUE; END IF;
    IF candidates = 1 THEN
      INSERT INTO public.medication_occurrences(profile_id,schedule_id,schedule_version_id,local_date,local_time,timezone_snapshot,medication_name,instructions,scheduled_at,requires_time_review)
        VALUES(p_profile_id,slot.id,candidate.id,selected,candidate.local_time,candidate.timezone_snapshot,candidate.medication_name,candidate.instructions,candidate_instant,candidate_instant IS NULL)
        ON CONFLICT (schedule_id,local_date) DO NOTHING;
    END IF;
  END LOOP;
  SELECT COALESCE(pg_catalog.jsonb_agg(row_data ORDER BY scheduled_order NULLS LAST,display_time,id),'[]'::jsonb) INTO records FROM (
    SELECT o.id, COALESCE(r.resolved_scheduled_at,o.scheduled_at) AS scheduled_order, COALESCE(r.resolved_local_time,o.local_time) AS display_time,
      pg_catalog.jsonb_build_object('id',o.id,'localDate',o.local_date,'localTime',o.local_time,'timezone',o.timezone_snapshot,
        'name',o.medication_name,'instructions',o.instructions,'scheduledAt',o.scheduled_at,'requiresReview',o.requires_time_review,
        'resolution',CASE WHEN r.id IS NULL THEN NULL ELSE pg_catalog.jsonb_build_object('decision',r.decision,'localTime',r.resolved_local_time,'scheduledAt',r.resolved_scheduled_at,'reviewedAt',r.reviewed_at) END,
        'revision',COALESCE(a.revision,0),'status',a.status,'reportedAt',a.reported_at,
        'reports',COALESCE((SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('revision',e.revision,'status',e.status,'reportedAt',e.reported_at) ORDER BY e.revision DESC)
          FROM public.medication_acknowledgment_events e WHERE e.occurrence_id=o.id),'[]'::jsonb)) AS row_data
    FROM public.medication_occurrences o
    LEFT JOIN public.medication_time_resolution_events r ON r.occurrence_id=o.id
    LEFT JOIN LATERAL (SELECT revision,status,reported_at FROM public.medication_acknowledgment_events WHERE occurrence_id=o.id ORDER BY revision DESC LIMIT 1) a ON true
    WHERE o.profile_id=p_profile_id AND o.local_date=selected
  ) rows;
  RETURN pg_catalog.jsonb_build_object('date',selected,'today',today,'minDate',today-89,'timezone',zone,'ambiguousCount',ambiguous,'occurrences',records);
END;
$fn$;
ALTER FUNCTION public.get_medication_day(text,uuid,date) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_medication_day(text,uuid,date) FROM PUBLIC,anon,authenticated,service_role,supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.get_medication_day(text,uuid,date) TO service_role;

CREATE FUNCTION public.acknowledge_medication(p_occurrence_id uuid,p_actor uuid,p_request_id uuid,p_expected_revision integer,p_status text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE profile text; zone text; o public.medication_occurrences%ROWTYPE; prior public.medication_acknowledgment_events%ROWTYPE; revision integer; today date;
BEGIN
  SELECT profile_id INTO profile FROM public.medication_occurrences WHERE id=p_occurrence_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not authorized.' USING ERRCODE='42501'; END IF;
  zone := private.lock_medication_reader(profile,p_actor,true);
  SELECT * INTO o FROM public.medication_occurrences WHERE id=p_occurrence_id FOR UPDATE;
  IF p_request_id IS NULL OR p_expected_revision IS NULL OR p_expected_revision < 0 OR p_expected_revision > 99 OR p_status IS NULL OR p_status NOT IN ('taken','not_yet','not_sure') THEN
    RAISE EXCEPTION 'Invalid report.' USING ERRCODE='22023'; END IF;
  SELECT * INTO prior FROM public.medication_acknowledgment_events WHERE request_id=p_request_id;
  IF FOUND THEN
    IF prior.occurrence_id<>o.id OR prior.actor_id<>p_actor OR prior.status<>p_status OR prior.revision<>p_expected_revision+1 THEN
      RAISE EXCEPTION 'Request conflict.' USING ERRCODE='40001'; END IF;
    RETURN pg_catalog.jsonb_build_object('revision',prior.revision,'status',prior.status,'reportedAt',prior.reported_at);
  END IF;
  today := (pg_catalog.clock_timestamp() AT TIME ZONE zone)::date;
  IF o.local_date < today-89 OR o.local_date > today THEN RAISE EXCEPTION 'Date outside history window.' USING ERRCODE='22023'; END IF;
  IF o.requires_time_review AND NOT EXISTS (SELECT 1 FROM public.medication_time_resolution_events r WHERE r.occurrence_id=o.id AND r.decision='time') THEN
    RAISE EXCEPTION 'Time needs caregiver review or was skipped.' USING ERRCODE='22023'; END IF;
  SELECT COALESCE(pg_catalog.max(e.revision),0) INTO revision FROM public.medication_acknowledgment_events e WHERE e.occurrence_id=o.id;
  IF revision<>p_expected_revision THEN RAISE EXCEPTION 'Report changed.' USING ERRCODE='40001'; END IF;
  IF revision>=100 THEN RAISE EXCEPTION 'Report correction limit reached.' USING ERRCODE='54000'; END IF;
  INSERT INTO public.medication_acknowledgment_events(occurrence_id,revision,status,actor_id,request_id)
    VALUES(o.id,revision+1,p_status,p_actor,p_request_id) RETURNING * INTO prior;
  RETURN pg_catalog.jsonb_build_object('revision',prior.revision,'status',prior.status,'reportedAt',prior.reported_at);
END;
$fn$;
ALTER FUNCTION public.acknowledge_medication(uuid,uuid,uuid,integer,text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.acknowledge_medication(uuid,uuid,uuid,integer,text) FROM PUBLIC,anon,authenticated,service_role,supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.acknowledge_medication(uuid,uuid,uuid,integer,text) TO service_role;

CREATE FUNCTION public.review_medication_time(p_profile_id text,p_actor uuid,p_occurrence_id uuid,p_request_id uuid,p_decision text,p_time text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE o public.medication_occurrences%ROWTYPE; r public.medication_time_resolution_events%ROWTYPE; instant timestamptz; v public.medication_schedule_versions%ROWTYPE; today date; zone text;
BEGIN
  zone := private.lock_medication_caregiver(p_profile_id,p_actor);
  SELECT * INTO o FROM public.medication_occurrences WHERE id=p_occurrence_id AND profile_id=p_profile_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not authorized.' USING ERRCODE='42501'; END IF;
  IF p_request_id IS NULL OR p_decision IS NULL OR p_decision NOT IN ('time','skip') OR (p_decision='skip' AND p_time IS NOT NULL)
    OR (p_decision='time' AND (p_time IS NULL OR p_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')) THEN
    RAISE EXCEPTION 'Invalid time review.' USING ERRCODE='22023'; END IF;
  SELECT * INTO r FROM public.medication_time_resolution_events WHERE request_id=p_request_id OR occurrence_id=o.id;
  IF FOUND THEN
    IF r.request_id<>p_request_id OR r.occurrence_id<>o.id OR r.actor_id<>p_actor OR r.decision<>p_decision
      OR r.resolved_local_time IS DISTINCT FROM p_time::time THEN RAISE EXCEPTION 'Review changed.' USING ERRCODE='40001'; END IF;
    RETURN pg_catalog.jsonb_build_object('ok',true);
  END IF;
  today := (pg_catalog.clock_timestamp() AT TIME ZONE zone)::date;
  IF NOT o.requires_time_review OR o.local_date<today-89 OR o.local_date>today THEN RAISE EXCEPTION 'Review unavailable.' USING ERRCODE='22023'; END IF;
  IF p_decision='time' THEN
    instant := private.medication_first_instant(o.local_date,p_time::time,o.timezone_snapshot);
    SELECT * INTO v FROM public.medication_schedule_versions WHERE id=o.schedule_version_id;
    IF instant IS NULL OR instant<v.effective_from OR (v.effective_until IS NOT NULL AND instant>=v.effective_until) THEN
      RAISE EXCEPTION 'Choose a valid time within this schedule version.' USING ERRCODE='22023'; END IF;
  END IF;
  INSERT INTO public.medication_time_resolution_events(occurrence_id,decision,resolved_local_time,resolved_scheduled_at,actor_id,request_id)
    VALUES(o.id,p_decision,p_time::time,instant,p_actor,p_request_id);
  RETURN pg_catalog.jsonb_build_object('ok',true);
END;
$fn$;
ALTER FUNCTION public.review_medication_time(text,uuid,uuid,uuid,text,text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.review_medication_time(text,uuid,uuid,uuid,text,text) FROM PUBLIC,anon,authenticated,service_role,supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.review_medication_time(text,uuid,uuid,uuid,text,text) TO service_role;
COMMENT ON TABLE public.medication_occurrences IS 'Immutable recurring-slot/local-date snapshots. On-demand only; ambiguity never creates a speculative dose.';
COMMENT ON TABLE public.medication_acknowledgment_events IS 'Append-only self-reported intake, not verified ingestion. 90-day selection is not deletion. Up to 100 reports per occurrence.';
COMMIT;
