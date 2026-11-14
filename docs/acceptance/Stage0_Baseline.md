# Stage 0 — Baseline record

Started: 14 November 2026. Repository baseline: `main` = `origin/main` = `de82f02` (`feat: complete Explore CMS and caregiver administration`).
No secrets, links or participant identifiers are recorded here.

## 1. Local checks at `de82f02` — PASS (14 Nov 2026, macOS arm64, Node 22.23.1)

| Check | Result |
|---|---|
| `node --test tests/*.test.mjs` | 337 / 337 pass |
| `tsc --noEmit --incremental false` | pass |
| `npm run lint` | pass |
| `npm run build` (+ Sharp runtime/route-trace verification) | pass (run on branch `stage1/auth-passwords`, which only adds files on top of `de82f02`) |

## 2. Local environment

`.env.local` (git-ignored) holds: Supabase URL/anon key/secret key, `OPENAI_API_KEY`, `COMPANION_ACCESS_CODE_HMAC_KEY`, `DATABASE_URL`, VAPID keys + `WEB_PUSH_TEST_ENABLED` (only used by unmerged branch `test/iphone-web-push`), `ADMIN_PASSWORD_RESET_ORIGIN=http://localhost:3000`, `DEV_ALLOWED_ORIGINS=<LAN IP>`. Supabase URL points to the shared project. Local dev server connects and Supabase Auth health responds 200.

## 3. Live database inventory — BLOCKED

The direct database host resolves to IPv6 only and this network has no IPv6, so `DATABASE_URL` cannot connect. **Action (developer):** in Supabase → Connect, copy the **Session pooler** connection string (IPv4) into `.env.local` as `DATABASE_POOLER_URL`; then rerun the read-only inventory (migrations history, tables, functions, RLS policy counts, `auth.users` triggers, buckets, lifecycle status counts) inside a `READ ONLY` transaction.

Known from the Auth admin API (read-only, 14 Nov): 50 Auth users in total (permanent + anonymous parent identities).

## 4. Items needing the owner / other developer

| Item | Who | Status |
|---|---|---|
| Active Vercel Production deployment SHA, build status, access protection on | Owner (Vercel dashboard) | ☐ |
| Location of the 10 Nov database recovery point; Storage (image bytes) backup; Supabase plan backup retention | Other developer | ☐ |
| Commit or share `design/`, `preparation/` and the modified `supabase/tests/caregiver_approval.sql` (exist only in their checkout) | Other developer | ☐ |
| Supabase Auth settings snapshot: SMTP (default or custom), confirm email, signup, anonymous sign-ins, Site URL, redirect allow-list, active hooks, email rate limit | Owner (Supabase dashboard) | ☐ |
| Remote branches not merged: `pilot/caregiver-usability` (old), `test/iphone-web-push` (5 weeks old, Web Push test) — keep or delete? | Owner | ☐ |

## 5. Events

- 14 Nov 2026: Supabase's default mailer hit its hourly limit, and there was no self-service reset. A developer's own account password was reset with the Auth admin API (temporary password, verified by a single login). **Change it with the new Change password feature once Stage 1 is deployed.**
