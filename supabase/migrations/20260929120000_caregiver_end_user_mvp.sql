BEGIN;

-- Associate each end-user profile with its caregiver's Supabase Auth account.
-- Keep this nullable so existing prototype profiles remain unassigned.
ALTER TABLE public.profiles
  ADD COLUMN caregiver_id uuid;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_caregiver_id_fkey
  FOREIGN KEY (caregiver_id)
  REFERENCES auth.users (id)
  ON DELETE CASCADE;

CREATE INDEX profiles_caregiver_id_idx
  ON public.profiles (caregiver_id);

-- Associate the existing health rows with end-user profiles.
ALTER TABLE public.health_info
  ADD CONSTRAINT health_info_user_id_fkey
  FOREIGN KEY (user_id)
  REFERENCES public.profiles (id)
  ON DELETE CASCADE;

ALTER TABLE public.health_info
  ALTER COLUMN user_id SET NOT NULL;

ALTER TABLE public.health_info
  ADD CONSTRAINT health_info_user_id_key UNIQUE (user_id);

-- Leave existing messages unassigned; new rows are scoped by the RLS policy.
ALTER TABLE public.messages
  ADD COLUMN user_id text;

ALTER TABLE public.messages
  ADD CONSTRAINT messages_user_id_fkey
  FOREIGN KEY (user_id)
  REFERENCES public.profiles (id)
  ON DELETE SET NULL;

CREATE INDEX messages_user_id_created_at_idx
  ON public.messages (user_id, created_at DESC);

-- The current dashboard and chat route expect user_id, type, content, and
-- created_at on memories. No memories table exists in the audited database.
CREATE TABLE public.memories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL
    REFERENCES public.profiles (id)
    ON DELETE CASCADE,
  type text NOT NULL,
  content text NOT NULL,
  created_at timestamp without time zone NOT NULL DEFAULT now()
);

CREATE INDEX memories_user_id_created_at_idx
  ON public.memories (user_id, created_at DESC);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.health_info ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memories ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_caregiver_access
  ON public.profiles
  FOR ALL
  TO authenticated
  USING (caregiver_id = (SELECT auth.uid()))
  WITH CHECK (caregiver_id = (SELECT auth.uid()));

CREATE POLICY health_info_caregiver_access
  ON public.health_info
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles AS p
      WHERE p.id = health_info.user_id
        AND p.caregiver_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles AS p
      WHERE p.id = health_info.user_id
        AND p.caregiver_id = (SELECT auth.uid())
    )
  );

CREATE POLICY messages_caregiver_access
  ON public.messages
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles AS p
      WHERE p.id = messages.user_id
        AND p.caregiver_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles AS p
      WHERE p.id = messages.user_id
        AND p.caregiver_id = (SELECT auth.uid())
    )
  );

CREATE POLICY memories_caregiver_access
  ON public.memories
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles AS p
      WHERE p.id = memories.user_id
        AND p.caregiver_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles AS p
      WHERE p.id = memories.user_id
        AND p.caregiver_id = (SELECT auth.uid())
    )
  );

-- The table is new, so grant authenticated users the CRUD operations needed
-- by the app. Existing grants on profiles, health_info, and messages are
-- intentionally left unchanged.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.memories TO authenticated;

COMMIT;
