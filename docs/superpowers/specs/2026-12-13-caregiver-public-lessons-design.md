# Caregiver public lessons — design

Owner decisions (13 Dec 2026): caregivers publish their own lessons to the public catalogue **directly, without admin review**; approach "pin an edition"; the public page shows the **caregiver's display name** as author. No other safeguards were chosen.

## Intent
Anyone who authors lessons — admins (already possible) and approved caregivers (new) — can make a lesson public. Both kinds appear in one "Public lessons" list on `/` and `/learn`, open at `/learn/{language}/{id}`, and get the QR button.

## Goals
- On a published course (`/courses/published/{courseId}`), the latest active edition that is eligible gets **Make public** / **Withdraw from public**.
- Exactly one public edition per course at a time; making a newer edition public replaces the older one.
- Public list and lesson page show "By {display name}" for caregiver lessons (Burmese: "{name} ရေးသားသည်" — added to `docs/Stage2_Burmese_Review.md`).
- Admins can withdraw any caregiver public lesson (a list on the admin Explore page).

## Non-goals (v1)
- Admin review before publishing; reporting/flagging by readers.
- "Make a copy" and "Share with my household" on a caregiver public lesson (they only work with admin editions today); hidden for caregiver lessons.
- Changing how admin lessons are made public.

## Approaches considered
1. **Pin an edition (chosen).** New table points at an existing frozen private edition. Smallest change; admin path untouched.
2. Copy on publish — duplicates text and media into a public store; more code, no gain because editions are immutable.
3. Move into admin CMS — caregivers lose ownership; CMS fills with caregiver lessons.

## Design
**Database (new forward migration, needs owner approval to apply live):**
- `public.explore_caregiver_public_editions(course_id text PK, edition_id uuid NOT NULL REFERENCES explore_private_editions(id), language text, author_name text, published_at, withdrawn_at, withdrawn_by uuid)`. RLS on, no direct grants except service-role SELECT (same pattern as `explore_public_editions`).
- `author_name` is a snapshot of `private.caregiver_accounts.display_name` at publish time (renaming later does not change old lessons; republish updates it).
- RPC `set_caregiver_public_edition(p_owner, p_course, p_edition, p_public boolean)` — service-role, `SECURITY DEFINER`, `search_path=''`: checks the edition belongs to `p_owner`, is `active`, matches the course; upserts or sets `withdrawn_at`. RPC `withdraw_caregiver_public_edition(p_course)` for admins re-checks admin status.

**Reading (`lib/explore-public.ts`):**
- `publicLesson` / `publicCourses` also read the new table for ids that match `draftIdPattern`; an entry is shown only while its edition is still `active` and `privateEditionLesson(edition)` is eligible (so archiving, or the 90-day review date passing, hides it automatically, like household shares).
- Items gain `author?: string`.

**Media:** `/api/learn/{language}/{id}/media/{key}` serves caregiver images from the private-edition bucket when the key belongs to the public edition (same WEBP checks).

**UI:**
- `published-course.tsx`: Make public / Withdraw from public on the eligible latest edition, with a one-line note "Anyone with the link can see this lesson and its pictures, with your name."
- Public list and lesson page: "By {name}".
- Admin Explore: small "Caregiver public lessons" list with Withdraw.

## Risks the owner accepted
- Pictures or AI-named buttons nobody checked become visible to anyone; the caregiver's display name is public.

## Left to the builder
Exact copy placement, test fakes, admin list layout.
