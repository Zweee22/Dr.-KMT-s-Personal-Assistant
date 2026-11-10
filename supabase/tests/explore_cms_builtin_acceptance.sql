-- MANUAL ONLY: psql, after the approved migration, with the trusted owner.
-- Uses an EXISTING, independently verified admin UUID; grants no roles.
-- Real JWT/RLS tests are in scripts/accept-explore-cms.mjs. This transaction
-- tests initial built-in allocation without retaining instructional editions.
\set ON_ERROR_STOP on
\prompt 'Verified existing admin Auth UUID: ' admin_id
BEGIN;
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'admin_id', 'role','authenticated','is_anonymous',false)::text, true) AS acceptance_claims
\gset
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id=auth.uid() AND is_anonymous IS FALSE) THEN
  RAISE EXCEPTION 'Verified existing human Auth account required';
 END IF;
END $$;
SET LOCAL ROLE authenticated;
DO $$
DECLARE id text; c jsonb; rev integer; v integer;
BEGIN
 IF NOT public.is_explore_admin() THEN RAISE EXCEPTION 'Existing administrator required'; END IF;
 IF EXISTS (SELECT 1 FROM public.explore_lesson_editions WHERE lesson_id IN ('google-maps-directions','google-translate-text'))
 THEN RAISE EXCEPTION 'Initial version test requires no pre-existing built-in CMS editions; do not remove real history'; END IF;
 FOREACH id IN ARRAY ARRAY['google-maps-directions','google-translate-text'] LOOP
  -- Any existing draft is restored by the final rollback.
  DELETE FROM public.explore_lesson_drafts WHERE lesson_id=id AND language='en';
  c := jsonb_build_object('id',id,'topic',CASE WHEN id='google-maps-directions' THEN 'google-maps' ELSE 'google-translate' END,
   'language','en','aliases','[]'::jsonb,'reviewDue',to_char(current_date+30,'YYYY-MM-DD'),
   'guide',jsonb_build_object('kind','guide','title','Acceptance fixture only','question','','notice','',
    'steps',jsonb_build_array(jsonb_build_object('heading','Can you see a result?','instruction','Read the result.',
     'checkpoint',jsonb_build_object('version',1,'noInstruction','Ask for help locating the result.','completion',true),
     'sourceIds','[]'::jsonb,'action','none','application','other','visualIntent','none','safetyNote',''))));
  INSERT INTO public.explore_lesson_drafts(lesson_id,language,content) VALUES(id,'en',c) RETURNING revision INTO rev;
  v := public.publish_explore_lesson(id,'en',rev);
  IF v<>3 THEN RAISE EXCEPTION 'First built-in edition must be v3'; END IF;
  c := jsonb_set(c,'{guide,steps,0,instruction}','"Read the updated result."'::jsonb);
  UPDATE public.explore_lesson_drafts SET content=c WHERE lesson_id=id AND language='en' RETURNING revision INTO rev;
  v := public.publish_explore_lesson(id,'en',rev);
  IF v<>4 THEN RAISE EXCEPTION 'Next built-in edition must be v4'; END IF;
 END LOOP;
END $$;
RESET ROLE;
-- Owner-level trigger defense, beyond ordinary authenticated column grants.
DO $$ BEGIN
 BEGIN
  UPDATE public.explore_lesson_editions SET content=content WHERE lesson_id='google-maps-directions' AND version=3;
  RAISE EXCEPTION 'Immutability update was incorrectly allowed';
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM <> 'Published editions are immutable' THEN RAISE; END IF;
 END;
 BEGIN
  DELETE FROM public.explore_lesson_editions WHERE lesson_id='google-maps-directions' AND version=3;
  RAISE EXCEPTION 'Immutability delete was incorrectly allowed';
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM <> 'Published editions are immutable' THEN RAISE; END IF;
 END;
END $$;
ROLLBACK;
-- Sequence values are intentionally NOT rolled back; harmless revision gaps remain.
