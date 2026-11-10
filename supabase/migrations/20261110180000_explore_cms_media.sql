BEGIN;
-- PREPARED ONLY. Requires separate approval before applying to the existing project.
DO $$ BEGIN
 IF current_user IN ('anon','authenticated','service_role','authenticator') THEN
  RAISE EXCEPTION 'Use the trusted migration owner';
 END IF;
END $$;
-- Private global instructional media, never household reference photos.
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('explore-lesson-media','explore-lesson-media',false,5242880,ARRAY['image/webp']);
-- Only the server upload endpoint writes normalized objects using its privileged
-- client AFTER verified CMS-admin authorization. No client INSERT/UPDATE/DELETE
-- policies, no upsert, no automatic media deletion.
CREATE FUNCTION public.can_read_explore_media(object_name text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT auth.uid() IS NOT NULL AND (
  public.is_explore_admin()
  OR EXISTS (SELECT 1 FROM public.explore_lesson_editions e WHERE
   e.content->'guide'->'steps' @> jsonb_build_array(jsonb_build_object('media',jsonb_build_object('key',object_name))))
  OR EXISTS (SELECT 1 FROM public.explore_saved_guides s JOIN public.profiles p ON p.id=s.profile_id
   WHERE p.end_user_auth_id=auth.uid() AND s.guide->'guide'->'steps' @> jsonb_build_array(jsonb_build_object('media',jsonb_build_object('key',object_name))))
 );
$$;
REVOKE ALL ON FUNCTION public.can_read_explore_media(text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.can_read_explore_media(text) TO authenticated;
CREATE POLICY explore_media_read ON storage.objects FOR SELECT TO authenticated
 USING (bucket_id='explore-lesson-media' AND public.can_read_explore_media(name));
-- Restrictive guards prevent unrelated broad Storage policies from exposing or
-- mutating this bucket. Privileged service_role bypass remains server-only.
CREATE POLICY explore_media_read_guard ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated
 USING (bucket_id<>'explore-lesson-media' OR public.can_read_explore_media(name));
CREATE POLICY explore_media_anon_guard ON storage.objects AS RESTRICTIVE FOR ALL TO anon
 USING (bucket_id<>'explore-lesson-media') WITH CHECK (bucket_id<>'explore-lesson-media');
CREATE POLICY explore_media_insert_guard ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
 WITH CHECK (bucket_id<>'explore-lesson-media');
CREATE POLICY explore_media_update_guard ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated
 USING (bucket_id<>'explore-lesson-media') WITH CHECK (bucket_id<>'explore-lesson-media');
CREATE POLICY explore_media_delete_guard ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated
 USING (bucket_id<>'explore-lesson-media');
CREATE OR REPLACE FUNCTION public.explore_lesson_structure_valid(c jsonb, p_id text, p_language text)
 RETURNS boolean LANGUAGE plpgsql STABLE SET search_path = '' AS $$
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
  IF st ? 'media' THEN
   a := st->'media';
   IF jsonb_typeof(a) IS DISTINCT FROM 'object'
    OR COALESCE(a->>'key','') !~ '^[a-f0-9-]{36}\.webp$'
    OR jsonb_typeof(a->'width') IS DISTINCT FROM 'number' OR jsonb_typeof(a->'height') IS DISTINCT FROM 'number'
    OR (a->>'width')::numeric NOT BETWEEN 1 AND 2048 OR (a->>'height')::numeric NOT BETWEEN 1 AND 2048
    OR (a->>'width')::numeric <> trunc((a->>'width')::numeric) OR (a->>'height')::numeric <> trunc((a->>'height')::numeric)
    OR jsonb_typeof(a->'alt') IS DISTINCT FROM 'string' OR char_length(public.explore_alias_key(a->>'alt')) NOT BETWEEN 1 AND 500
    OR jsonb_typeof(a->'attribution') IS DISTINCT FROM 'string' OR char_length(public.explore_alias_key(a->>'attribution')) NOT BETWEEN 1 AND 500
    OR a->'reviewed' IS DISTINCT FROM 'true'::jsonb
    OR (a->>'alt') ~* '(https?://|www\.|</?[[:alpha:]])' OR (a->>'attribution') ~* '(https?://|www\.|</?[[:alpha:]])'
    OR EXISTS (SELECT 1 FROM jsonb_object_keys(a) AS keys(key) WHERE key NOT IN ('key','width','height','alt','attribution','reviewed'))
    OR NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id='explore-lesson-media' AND o.name=a->>'key')
    THEN RETURN false; END IF;
  END IF;
  IF st ? 'visualId' AND st->'visualId' <> 'null'::jsonb THEN
   IF jsonb_typeof(st->'visualId') IS DISTINCT FROM 'string' OR st->>'visualId' !~ '^[a-z][a-z0-9-]{0,99}$' THEN RETURN false; END IF;
  END IF;
 END LOOP;
 IF (SELECT count(DISTINCT src.id) FROM jsonb_array_elements(g->'steps') steps(value) CROSS JOIN LATERAL jsonb_array_elements_text(steps.value->'sourceIds') src(id))>4 THEN RETURN false; END IF;
 RETURN true;
EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN RETURN false;
END;
$$;
COMMIT;
