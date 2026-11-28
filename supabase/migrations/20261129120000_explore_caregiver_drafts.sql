BEGIN;
DO $$ BEGIN
 IF current_user IN ('anon','authenticated','service_role','authenticator') THEN
  RAISE EXCEPTION 'Use the trusted migration owner';
 END IF;
END $$;

CREATE TABLE public.explore_caregiver_drafts (
 id text PRIMARY KEY CHECK (id ~ '^draft-[a-f0-9-]{36}$'),
 owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
 content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object' AND octet_length(content::text) <= 262144),
 source_id text,
 source_language text,
 source_version integer,
 source_title text,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 deleted_at timestamptz,
 owned_media text[] NOT NULL DEFAULT ARRAY[]::text[],
 retired_media text[] NOT NULL DEFAULT ARRAY[]::text[],
 CHECK (deleted_at IS NOT NULL OR (content->>'id') IS NOT DISTINCT FROM id),
 CHECK (num_nonnulls(source_id, source_language, source_version, source_title) IN (0,4)),
 FOREIGN KEY (source_id,source_language,source_version)
  REFERENCES public.explore_lesson_editions(lesson_id,language,version)
);
CREATE INDEX explore_caregiver_drafts_owner ON public.explore_caregiver_drafts(owner_id,updated_at DESC,id)
 WHERE deleted_at IS NULL;
ALTER TABLE public.explore_caregiver_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.explore_caregiver_drafts FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.explore_caregiver_drafts TO authenticated;
CREATE POLICY caregiver_draft_owner_read ON public.explore_caregiver_drafts FOR SELECT TO authenticated
 USING (deleted_at IS NULL AND owner_id=(SELECT auth.uid()) AND (SELECT public.is_approved_caregiver()));

CREATE FUNCTION public.write_explore_caregiver_draft(
 p_owner uuid, p_id text, p_revision integer, p_content jsonb,
 p_source_id text DEFAULT NULL, p_source_language text DEFAULT NULL,
 p_source_version integer DEFAULT NULL, p_source_title text DEFAULT NULL, p_upload text DEFAULT NULL
) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE next_revision integer;
BEGIN
 -- Hold the account row while checking the same lifecycle gate used for session reads.
 PERFORM 1 FROM private.caregiver_accounts a JOIN auth.users u ON u.id=a.auth_user_id
 WHERE a.auth_user_id=p_owner AND a.status='approved' AND u.is_anonymous IS FALSE
 AND u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL FOR SHARE OF a,u;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF p_revision=0 AND p_content IS NOT NULL THEN
  IF p_source_id IS NOT NULL THEN
   PERFORM 1 FROM public.explore_public_editions p
    JOIN public.explore_lesson_editions e USING (lesson_id,language,version)
    WHERE p.lesson_id=p_source_id AND p.language=p_source_language AND p.version=p_source_version
     AND p.withdrawn_at IS NULL AND (e.content->>'reviewDue') >= to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD')
    FOR SHARE OF p;
   IF NOT FOUND THEN RETURN NULL; END IF;
  END IF;
  INSERT INTO public.explore_caregiver_drafts(id,owner_id,content,source_id,source_language,source_version,source_title)
   VALUES (p_id,p_owner,p_content,p_source_id,p_source_language,p_source_version,p_source_title)
   ON CONFLICT (id) DO NOTHING RETURNING revision INTO next_revision;
 ELSE
  IF p_upload IS NOT NULL AND p_upload !~ '^[a-f0-9-]{36}\.webp$' THEN RETURN NULL; END IF;
  UPDATE public.explore_caregiver_drafts d
   SET content=coalesce(p_content,'{}'::jsonb), revision=revision+1, updated_at=now(),
       owned_media=ARRAY(SELECT key FROM unnest(d.owned_media || coalesce(ARRAY_REMOVE(ARRAY[p_upload],NULL),ARRAY[]::text[])) key
         WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(p_content->'guide'->'steps','[]'::jsonb)) step WHERE step->'media'->>'key'=key)),
       retired_media=d.retired_media || ARRAY(SELECT key FROM unnest(d.owned_media) key
         WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(p_content->'guide'->'steps','[]'::jsonb)) step WHERE step->'media'->>'key'=key)),
       deleted_at=CASE WHEN p_content IS NULL THEN now() ELSE NULL END
   WHERE id=p_id AND owner_id=p_owner AND revision=p_revision AND deleted_at IS NULL
   RETURNING revision INTO next_revision;
 END IF;
 RETURN next_revision;
END $$;
REVOKE ALL ON FUNCTION public.write_explore_caregiver_draft(uuid,text,integer,jsonb,text,text,integer,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.write_explore_caregiver_draft(uuid,text,integer,jsonb,text,text,integer,text,text) TO service_role;

GRANT SELECT (id,owner_id,retired_media), UPDATE (retired_media) ON public.explore_caregiver_drafts TO service_role;

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 VALUES ('explore-caregiver-draft-media','explore-caregiver-draft-media',false,5242880,ARRAY['image/webp']);
CREATE POLICY caregiver_draft_media_client_guard ON storage.objects AS RESTRICTIVE FOR ALL TO anon,authenticated
 USING (bucket_id <> 'explore-caregiver-draft-media') WITH CHECK (bucket_id <> 'explore-caregiver-draft-media');
NOTIFY pgrst, 'reload schema';
COMMIT;
