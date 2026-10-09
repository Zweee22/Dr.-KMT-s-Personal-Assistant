# Study caregiver approval rollout

Foundation: `20261009150000_caregiver_approval_foundation.sql` (already manually applied). Enforcement: `20261009160000_enforce_caregiver_approval.sql` (not applied).

Older adults use only the existing QR/link and PIN. Anonymous Auth creation, mapped chat/photos, logout and re-pairing never require caregiver approval. Keep global signup and anonymous sign-in enabled. Leave the Auth hook disabled until the final checkpoint.

## SQL Editor administration

Run as the trusted `postgres` administrator only. Replace placeholders privately; never commit completed scripts or copy results containing participant information. These are manual transactions, not public RPCs. No admin UI is provided.

Approve registration without overwriting an existing binding:

```sql
BEGIN;
INSERT INTO private.approved_caregivers (email, enabled)
VALUES (pg_catalog.lower(pg_catalog.btrim('<approved-email>')), true)
ON CONFLICT (email) DO UPDATE SET enabled = true;
COMMIT;
```

Bind after email confirmation (also use for existing legitimate accounts). Obtain the existing UUID from Supabase Auth administration; do not create a replacement user or change the UUID:

```sql
BEGIN;
DO $binding$
DECLARE
  expected_email text := pg_catalog.lower(pg_catalog.btrim('<approved-email>'));
  expected_uuid uuid := '<confirmed-auth-uuid>'::uuid;
BEGIN
  PERFORM 1 FROM auth.users
    WHERE id = expected_uuid AND is_anonymous IS FALSE
      AND email_confirmed_at IS NOT NULL AND deleted_at IS NULL
      AND pg_catalog.lower(pg_catalog.btrim(email)) = expected_email
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Identity is not eligible for binding.'; END IF;
  PERFORM 1 FROM private.approved_caregivers
    WHERE email = expected_email AND enabled
      AND (auth_user_id IS NULL OR auth_user_id = expected_uuid)
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Approval is absent, disabled, or already bound.'; END IF;
  UPDATE private.approved_caregivers SET auth_user_id = expected_uuid
    WHERE email = expected_email;
END;
$binding$;
COMMIT;
```

The unique UUID constraint also rejects bindings to another approval. Never bypass identity checks to repair a conflict. Approval follows the UUID if the account later changes email; replacement accounts require reviewed rebinding.

Disable eligibility without deleting application data:

```sql
UPDATE private.approved_caregivers SET enabled = false
WHERE email = pg_catalog.lower(pg_catalog.btrim('<approved-email>'));
```

This denies subsequent caregiver operations once enforcement is deployed. It does not delete records, cancel in-flight work, or release legitimate Companion mappings.

## Deployment checkpoints

1. Confirm foundation objects/permissions, private schema unexposed, hook disabled, and live policy names/definitions match the enforcement migration. Unexpected permissive policies require separate review.
2. Approve and bind **every existing legitimate caregiver** before deploying application checks. Do not approve all permanent users automatically.
3. Deploy the reviewed application authorization changes through the normal release workflow. Confirm the production build succeeds in an environment able to fetch the existing Google Fonts. No database enforcement or hook activation yet.
4. **STOP checkpoint: sign in as an approved existing caregiver and verify the dashboard loads, shows existing profiles, and Home & Services/chat/photo workflows work.** Verify an unapproved permanent user receives the approval-required screen. Resolve failures before applying RLS enforcement.
5. Apply only the reviewed enforcement migration; do not blindly push the incomplete migration baseline. Record manual application in migration history through the agreed workflow.
6. Verify caregiver create/edit/delete, chat/history, photo upload/replacement/delete; cross-profile denial; direct database/Storage denial for unapproved accounts. Verify fresh anonymous pairing/chat/history/photos/logout/re-pairing with no enrollment prompts.
7. Test Before User Created with approved/unapproved permanent registration, malformed input, and genuine anonymous creation in a separate test project. Enable the production hook only after approval, then verify both flows. Existing confirmed users log in normally.
8. New participants: approve email, register/confirm, manually bind UUID, then reload dashboard. Conversion of an anonymous account alone must not grant caregiver eligibility.

## Local SQL regression

`supabase/tests/caregiver_approval.sql` uses synthetic fixtures and ROLLBACK. Run only in a disposable compatible test database after both migrations, as postgres. It is not a production preflight script. Full Storage API, hook integration and browser regressions remain manual rollout checks.

## Recovery

If application approval fails, fix the approved binding/permissions before enforcement. After enforcement, restore a legitimate binding rather than broadening policies. Any policy rollback needs a new reviewed forward migration and must preserve independent Companion policies. Disabling the hook restores public registration, so do so only as an explicit administrative decision. Never drop registry data or use CASCADE as routine recovery.

## Current readiness limitations

The enforcement migration was reviewed against latest tracked policy definitions and the S10 verification summary. Exact production policy exports are not stored in this checkout; that summary alone cannot establish expression-by-expression parity. Before application, compare the live metadata with all 14 ALTER POLICY targets, including permissive/restrictive status and role/command scope. Preserve independent end-user policies and the existing UPDATE prohibition. Do not apply if an unexpected permissive access path exists.

Local PostgreSQL, Supabase CLI and Docker executables were unavailable during readiness review. The SQL regression script has not been executed. Run it in a disposable compatible Supabase project before production policy enforcement; never use production for synthetic fixtures.
