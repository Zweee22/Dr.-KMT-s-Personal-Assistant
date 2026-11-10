BEGIN;
-- Install as the trusted migration owner (normally postgres), never an app role.
-- Fail rather than create SECURITY DEFINER objects owned by a client role.
DO $$ BEGIN
 IF current_user IN ('anon','authenticated','service_role','authenticator') THEN
  RAISE EXCEPTION 'Use the trusted migration owner';
 END IF;
END $$;
CREATE TABLE public.explore_admins (
 auth_user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 granted_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.explore_admins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.explore_admins FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.explore_admins TO authenticated;
CREATE POLICY explore_admin_self ON public.explore_admins FOR SELECT TO authenticated USING (auth_user_id = (SELECT auth.uid()));
CREATE FUNCTION public.is_explore_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT COALESCE(((SELECT auth.jwt())->>'is_anonymous')::boolean, true) IS FALSE
 AND EXISTS (SELECT 1 FROM public.explore_admins WHERE auth_user_id = (SELECT auth.uid()));
$$;
REVOKE ALL ON FUNCTION public.is_explore_admin() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_explore_admin() TO authenticated;
CREATE TABLE public.explore_lesson_drafts (
 lesson_id text NOT NULL CHECK (lesson_id ~ '^[a-z][a-z0-9-]{0,79}$'),
 language text NOT NULL CHECK (language IN ('en','my')),
 revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
 content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object' AND octet_length(content::text) <= 262144
  AND (content->>'id') IS NOT DISTINCT FROM lesson_id AND (content->>'language') IS NOT DISTINCT FROM language),
 title text GENERATED ALWAYS AS (content->'guide'->>'title') STORED,
 topic text GENERATED ALWAYS AS (content->>'topic') STORED,
 updated_at timestamptz NOT NULL DEFAULT now(),
 updated_by uuid NOT NULL DEFAULT auth.uid(),
 PRIMARY KEY (lesson_id, language)
);
-- Global monotonic revisions prevent stale writes after delete/re-create (ABA).
CREATE SEQUENCE public.explore_draft_revision_seq AS integer;
REVOKE ALL ON SEQUENCE public.explore_draft_revision_seq FROM PUBLIC, anon, authenticated, service_role;
CREATE FUNCTION public.stamp_explore_draft() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF NOT public.is_explore_admin() THEN RAISE EXCEPTION 'Administrator required'; END IF;
 IF TG_OP = 'UPDATE' AND (NEW.lesson_id IS DISTINCT FROM OLD.lesson_id OR NEW.language IS DISTINCT FROM OLD.language)
 THEN RAISE EXCEPTION 'Draft identity is immutable'; END IF;
 NEW.revision := pg_catalog.nextval('public.explore_draft_revision_seq'::regclass);
 NEW.updated_at := pg_catalog.now();
 NEW.updated_by := auth.uid();
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.stamp_explore_draft() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER explore_draft_stamp BEFORE INSERT OR UPDATE ON public.explore_lesson_drafts
 FOR EACH ROW EXECUTE FUNCTION public.stamp_explore_draft();
CREATE TABLE public.explore_lesson_editions (
 lesson_id text NOT NULL,
 language text NOT NULL CHECK (language IN ('en','my')),
 version integer NOT NULL CHECK (version > 0),
 content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object' AND octet_length(content::text) <= 262144),
 title text GENERATED ALWAYS AS (content->'guide'->>'title') STORED,
 topic text GENERATED ALWAYS AS (content->>'topic') STORED,
 published_at timestamptz NOT NULL DEFAULT now(),
 published_by uuid NOT NULL,
 PRIMARY KEY (lesson_id, language, version)
);
ALTER TABLE public.explore_lesson_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.explore_lesson_editions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.explore_lesson_drafts, public.explore_lesson_editions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.explore_lesson_drafts TO authenticated;
GRANT SELECT (lesson_id, language, version, content, title, topic, published_at) ON public.explore_lesson_editions TO authenticated;
CREATE POLICY explore_drafts_admin ON public.explore_lesson_drafts TO authenticated
 USING ((SELECT public.is_explore_admin())) WITH CHECK ((SELECT public.is_explore_admin()));
-- Global instructional content only: no household or learner records in editions.
CREATE POLICY explore_editions_read ON public.explore_lesson_editions FOR SELECT TO authenticated USING (true);
CREATE FUNCTION public.explore_edition_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN RAISE EXCEPTION 'Published editions are immutable'; END;
$$;
REVOKE ALL ON FUNCTION public.explore_edition_immutable() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER explore_edition_immutable BEFORE UPDATE OR DELETE ON public.explore_lesson_editions
 FOR EACH ROW EXECUTE FUNCTION public.explore_edition_immutable();
-- Same key as normalizeCmsAlias: ECMAScript edge whitespace, ASCII case.
CREATE FUNCTION public.explore_alias_key(value text) RETURNS text
 LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
 SELECT translate(btrim(value, U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'),
 'ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyz');
$$;
REVOKE ALL ON FUNCTION public.explore_alias_key(text) FROM PUBLIC, anon, authenticated, service_role;
-- Structural publication gate only. Factual/source/visual eligibility and
-- instructional safety remain checked by TypeScript before learner selection.
CREATE FUNCTION public.explore_lesson_structure_valid(c jsonb, p_id text, p_language text)
 RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
DECLARE g jsonb; st jsonb; cp jsonb; a jsonb; n integer; i integer := 0; field text; val text;
BEGIN
 IF c IS NULL OR jsonb_typeof(c) IS DISTINCT FROM 'object' OR octet_length(c::text)>262144
 OR p_id IS NULL OR p_id !~ '^[a-z][a-z0-9-]{0,79}$' OR p_language IS NULL OR p_language NOT IN ('en','my')
 OR c->>'id' IS DISTINCT FROM p_id OR c->>'language' IS DISTINCT FROM p_language
 OR COALESCE(c->>'topic','') NOT IN ('google-maps','google-translate','grab','uber','food-ordering','online-payments','hotel-booking')
 OR jsonb_typeof(c->'aliases') IS DISTINCT FROM 'array'
 OR jsonb_typeof(c->'reviewDue') IS DISTINCT FROM 'string' THEN RETURN false; END IF;
 IF jsonb_array_length(c->'aliases')>20 OR c->>'reviewDue' !~ '^\d{4}-\d{2}-\d{2}$'
 OR to_char((c->>'reviewDue')::date,'YYYY-MM-DD') IS DISTINCT FROM c->>'reviewDue' THEN RETURN false; END IF;
 FOR a IN SELECT value FROM jsonb_array_elements(c->'aliases') LOOP
  IF jsonb_typeof(a) IS DISTINCT FROM 'string' OR char_length(public.explore_alias_key(a#>>'{}')) NOT BETWEEN 1 AND 180 OR char_length(a#>>'{}')>180
  OR (a#>>'{}') ~* '(https?://|www\.|</?[[:alpha:]])' THEN RETURN false; END IF;
 END LOOP;
 IF jsonb_array_length(c->'aliases')=0 AND p_id NOT IN ('google-maps-directions','google-translate-text') THEN RETURN false; END IF;
 g := c->'guide';
 IF jsonb_typeof(g) IS DISTINCT FROM 'object' OR g->>'kind' IS DISTINCT FROM 'guide'
 OR g->>'question' IS DISTINCT FROM '' OR jsonb_typeof(g->'title') IS DISTINCT FROM 'string'
 OR char_length(public.explore_alias_key(g->>'title')) NOT BETWEEN 1 AND 180
 OR jsonb_typeof(g->'notice') IS DISTINCT FROM 'string' OR char_length(g->>'notice')>900
 OR jsonb_typeof(g->'steps') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
 IF (g->>'title') ~* '(https?://|www\.|</?[[:alpha:]])' OR (g->>'notice') ~* '(https?://|www\.|</?[[:alpha:]])' THEN RETURN false; END IF;
 n := jsonb_array_length(g->'steps'); IF n NOT BETWEEN 1 AND 10 THEN RETURN false; END IF;
 FOR st IN SELECT value FROM jsonb_array_elements(g->'steps') LOOP
  i := i+1; cp := st->'checkpoint';
  IF jsonb_typeof(st) IS DISTINCT FROM 'object' OR jsonb_typeof(cp) IS DISTINCT FROM 'object'
  OR cp->'version' IS DISTINCT FROM '1'::jsonb OR cp->'completion' IS DISTINCT FROM to_jsonb(i=n)
  OR jsonb_typeof(cp->'noInstruction') IS DISTINCT FROM 'string'
  OR char_length(public.explore_alias_key(cp->>'noInstruction')) NOT BETWEEN 1 AND 700 THEN RETURN false; END IF;
  FOREACH field IN ARRAY ARRAY['heading','instruction','safetyNote'] LOOP
   IF jsonb_typeof(st->field) IS DISTINCT FROM 'string' THEN RETURN false; END IF;
   val := st->>field;
   IF char_length(val)>(CASE field WHEN 'heading' THEN 180 WHEN 'instruction' THEN 700 ELSE 500 END)
    OR (field<>'safetyNote' AND public.explore_alias_key(val)='') OR val ~* '(https?://|www\.|</?[[:alpha:]])' THEN RETURN false; END IF;
  END LOOP;
  IF (cp->>'noInstruction') ~* '(https?://|www\.|</?[[:alpha:]])'
  OR jsonb_typeof(st->'sourceIds') IS DISTINCT FROM 'array'
  OR COALESCE(st->>'action','') NOT IN ('none','tap','type','search','swipe','go-back')
  OR COALESCE(st->>'application','') NOT IN ('other','google-maps','google-translate','grab')
  OR COALESCE(st->>'visualIntent','') NOT IN ('none','open-app','select-languages','view-text-translation','enter-destination','get-directions','select-travel-mode','review-route','start-navigation') THEN RETURN false; END IF;
  IF jsonb_array_length(st->'sourceIds')>4 THEN RETURN false; END IF;
  FOR a IN SELECT value FROM jsonb_array_elements(st->'sourceIds') LOOP
   IF jsonb_typeof(a) IS DISTINCT FROM 'string' OR (a#>>'{}') !~ '^[a-z][a-z0-9-]{0,99}$' THEN RETURN false; END IF;
  END LOOP;
  IF st ? 'visualId' AND st->'visualId' <> 'null'::jsonb THEN
   IF jsonb_typeof(st->'visualId') IS DISTINCT FROM 'string' OR st->>'visualId' !~ '^[a-z][a-z0-9-]{0,99}$' THEN RETURN false; END IF;
  END IF;
 END LOOP;
 IF (SELECT count(DISTINCT src.id) FROM jsonb_array_elements(g->'steps') steps(value) CROSS JOIN LATERAL jsonb_array_elements_text(steps.value->'sourceIds') src(id))>4 THEN RETURN false; END IF;
 RETURN true;
EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN RETURN false;
END;
$$;
REVOKE ALL ON FUNCTION public.explore_lesson_structure_valid(jsonb,text,text) FROM PUBLIC, anon, authenticated, service_role;
CREATE FUNCTION public.publish_explore_lesson(p_id text, p_language text, p_revision integer) RETURNS integer
 LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE d public.explore_lesson_drafts; v integer;
BEGIN
 IF NOT public.is_explore_admin() THEN RAISE EXCEPTION 'Administrator required'; END IF;
 -- Serialize publishing, including alias ownership and next-version allocation.
 PERFORM pg_catalog.pg_advisory_xact_lock(91800511);
 SELECT * INTO d FROM public.explore_lesson_drafts WHERE lesson_id=p_id AND language=p_language FOR UPDATE;
 IF NOT FOUND OR p_revision IS NULL OR d.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Draft changed'; END IF;
 IF NOT public.explore_lesson_structure_valid(d.content,p_id,p_language)
 OR (d.content->>'reviewDue')::date < current_date THEN RAISE EXCEPTION 'Invalid lesson'; END IF;
 IF EXISTS (SELECT 1 FROM public.explore_lesson_editions e WHERE e.lesson_id=p_id AND e.language=p_language AND (e.content - 'version')=(d.content - 'version'))
 THEN RAISE EXCEPTION 'This content was already published'; END IF;
 IF EXISTS (
  SELECT 1 FROM (SELECT DISTINCT ON (lesson_id, language) * FROM public.explore_lesson_editions ORDER BY lesson_id, language, version DESC) e,
   LATERAL jsonb_array_elements_text(e.content->'aliases') a,
   LATERAL jsonb_array_elements_text(d.content->'aliases') b
  WHERE e.language=p_language AND e.lesson_id<>p_id AND public.explore_alias_key(a.value)=public.explore_alias_key(b.value)
 ) THEN RAISE EXCEPTION 'Request alias belongs to another lesson'; END IF;
 SELECT greatest(COALESCE(max(version),0), CASE WHEN p_id IN ('google-maps-directions','google-translate-text') THEN 2 ELSE 0 END)+1 INTO v
 FROM public.explore_lesson_editions WHERE lesson_id=p_id AND language=p_language;
 INSERT INTO public.explore_lesson_editions(lesson_id,language,version,content,published_by)
 VALUES(p_id,p_language,v,pg_catalog.jsonb_set(d.content,'{version}',pg_catalog.to_jsonb(v)),auth.uid());
 RETURN v;
END;
$$;
REVOKE ALL ON FUNCTION public.publish_explore_lesson(text,text,integer) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.publish_explore_lesson(text,text,integer) TO authenticated;
COMMIT;
