# slow-tech.net as the one production address — short design

Approved by the owner 2026-12-07.

**Why:** the product should be shared under its own name (`slow-tech.net`), not the Vercel address. Nothing has been shared yet and the pilot has not started, so moving now costs no real user anything.

**Goal:** every link the app hands out in Production (companion access link and its QR) uses `https://slow-tech.net`, and the old `dr-kmt-s-personal-assistant.vercel.app` address sends visitors there.
**Non-goals:** `www.slow-tech.net` (no DNS record yet; add in Vercel Domains later if wanted). Lesson QR codes (next piece of work).
**Anti-goal:** breaking Preview deployments or localhost, which keep their own address.

## Approaches
- **A. Keep both addresses working, only new links use slow-tech.net.** Safe for paired parents, but two live addresses means two separate parent sessions and confusing links.
- **B. One address: old address redirects to slow-tech.net (chosen).** Clean; only TEST parents must re-scan and re-enter their PIN. Chosen because there are no real users yet.

## Design
- `lib/production-origin.ts` holds `PRODUCTION_ORIGIN = "https://slow-tech.net"` and the old host; the companion-access route and the caregiver access section use it instead of the hard-coded Vercel address.
- `next.config.ts` adds one permanent redirect: host `dr-kmt-s-personal-assistant.vercel.app`, any path → `https://slow-tech.net/<same path>` (query kept). Only that exact host matches.
- Tests: Production returns the new origin; the redirect rule matches only the old host.

## Outside the code (owner / original developer, dashboards)
- Supabase → Authentication → URL Configuration: Site URL `https://slow-tech.net`; add `https://slow-tech.net/**` to Redirect URLs.
- Vercel → Environment Variables (Production): `ADMIN_PASSWORD_RESET_ORIGIN=https://slow-tech.net`, then redeploy.
