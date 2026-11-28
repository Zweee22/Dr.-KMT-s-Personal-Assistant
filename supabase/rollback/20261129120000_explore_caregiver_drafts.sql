BEGIN;
-- Use only for an unused installation. Revert the application first.
LOCK public.explore_caregiver_drafts IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM public.explore_caregiver_drafts)
 OR EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id='explore-caregiver-draft-media') THEN
  RAISE EXCEPTION 'Keep the private draft data and bucket. Roll back the application only.';
 END IF;
END $$;
DROP POLICY caregiver_draft_media_client_guard ON storage.objects;
DELETE FROM storage.buckets WHERE id='explore-caregiver-draft-media';
DROP FUNCTION public.write_explore_caregiver_draft(uuid,text,integer,jsonb,text,text,integer,text,text);
DROP TABLE public.explore_caregiver_drafts;
NOTIFY pgrst, 'reload schema';
COMMIT;
