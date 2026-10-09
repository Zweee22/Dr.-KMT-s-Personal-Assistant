BEGIN;

-- Password storage is discontinued. This permanently removes existing values.
-- Preserve every other home-services column, row, grant, and RLS policy.
-- Unexpected dependencies must block removal rather than be dropped implicitly.
ALTER TABLE public.home_services DROP COLUMN wifi_password RESTRICT;

COMMIT;
