BEGIN;

-- Keep the existing RESTRICTIVE, FOR UPDATE, TO authenticated policy.
-- USING blocks updates to existing Reference Photo objects, including moves out.
-- WITH CHECK blocks updates moving other objects into this bucket.
-- Other buckets still pass this guard; their other policies remain authoritative.
ALTER POLICY care_companion_reference_photos_update_guard
ON storage.objects
USING (bucket_id <> 'care-companion-reference-photos')
WITH CHECK (bucket_id <> 'care-companion-reference-photos');

COMMIT;

-- Read-only verification (run separately after application; no object data):
-- SELECT schemaname, tablename, policyname, permissive, roles, cmd,
--   qual, with_check
-- FROM pg_catalog.pg_policies
-- WHERE schemaname = 'storage'
--   AND tablename = 'objects'
--   AND policyname = 'care_companion_reference_photos_update_guard';
-- Expected: exactly one row, RESTRICTIVE, {authenticated}, UPDATE.
-- Both qual and with_check must be bucket_id <> 'care-companion-reference-photos'
-- (PostgreSQL may show parentheses and a ::text cast).
-- Compare all other Storage policies and table grants before/after separately.
