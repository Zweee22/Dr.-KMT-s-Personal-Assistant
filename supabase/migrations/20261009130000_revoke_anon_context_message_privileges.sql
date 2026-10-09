BEGIN;

-- Unauthenticated database access is not used by these application workflows.
-- Supabase anonymous Auth sessions use authenticated, not the anon role.
-- Preserve RLS, authenticated/service_role grants, and profile column grants.
REVOKE ALL PRIVILEGES ON TABLE
  public.health_info,
  public.memories,
  public.messages
FROM anon;

COMMIT;

-- Read-only verification (run separately after application; no row data):
-- SELECT table_name, privilege,
--   pg_catalog.has_table_privilege('anon', table_name, privilege) AS effective_access
-- FROM (VALUES ('public.health_info'), ('public.memories'), ('public.messages'))
--   AS tables(table_name)
-- CROSS JOIN (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'),
--   ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) AS privileges(privilege)
-- ORDER BY table_name, privilege;
-- Expected: effective_access is false for every row. A true result requires
-- separate investigation of PUBLIC/inherited privileges; do not broaden this fix.
-- Check explicit column grants separately, without selecting application data:
-- SELECT table_name, column_name, grantee, privilege_type
-- FROM information_schema.column_privileges
-- WHERE table_schema = 'public'
--   AND table_name IN ('health_info', 'memories', 'messages')
--   AND grantee IN ('anon', 'PUBLIC');
-- Expected: no rows. Also compare RLS and other roles' grants before/after.
