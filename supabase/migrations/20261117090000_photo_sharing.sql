-- Caregiver photo settings (Stage 3, photo part):
-- 1) Share one reference photo with both of a caregiver's people as LINKED COPIES: one row per
--    person (each in that person's own Storage folder), tied together by `share_group`. Every
--    existing security rule (RLS, Storage folder policies, chat-history FK, 10-photo limit,
--    parent access) applies unchanged to each copy. The group id grants nothing by itself.
-- 2) Per-person switch: show the caregiver's photos in this person's Explore lessons.
-- No policy changes. Apply ONCE with explicit owner approval.
BEGIN;

ALTER TABLE public.reference_photos ADD COLUMN IF NOT EXISTS share_group uuid NULL;
CREATE INDEX IF NOT EXISTS reference_photos_share_group_idx
  ON public.reference_photos (share_group) WHERE share_group IS NOT NULL;
COMMENT ON COLUMN public.reference_photos.share_group IS
  'Linked copies of one photo across a caregiver''s people; changes are applied to the whole group by the caregiver UI.';

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS lesson_photos boolean NOT NULL DEFAULT true;
COMMENT ON COLUMN public.profiles.lesson_photos IS
  'Caregiver switch: show their reference photos in this person''s Explore lessons.';
-- Column-level grants follow the existing profiles pattern; RLS still limits rows.
GRANT SELECT (lesson_photos) ON public.profiles TO authenticated;
GRANT UPDATE (lesson_photos) ON public.profiles TO authenticated;

COMMIT;
