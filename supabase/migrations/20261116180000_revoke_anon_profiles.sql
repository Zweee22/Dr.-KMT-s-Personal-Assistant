-- Defence in depth: the public (anon) key must not hold any privilege on public.profiles.
-- RLS already hides every row from anon (audit 16 Nov 2026: 0 rows visible), but the leftover
-- SELECT grant (names, date of birth, notes) would expose data if a permissive policy were
-- ever added by mistake. The app never reads profiles with the anon role (pairing uses the
-- service role; everything else requires a session). Revoking table privileges also revokes
-- the column privileges. Apply ONCE with owner approval.
BEGIN;
REVOKE ALL ON TABLE public.profiles FROM anon;
COMMIT;
