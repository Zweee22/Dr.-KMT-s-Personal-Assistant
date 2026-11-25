# Astryx-only UI migration

**Branch:** `design/astryx`. It was cut from `redesign/warm-calm` and keeps that branch's behaviour fixes. It is local only and not released.

**Owner decisions (25 Nov 2026):**
- Every component, layout, typography choice, icon and colour comes from Astryx (`@astryxdesign/core` 0.7.17).
- The theme is stock **Neutral**, through `care-neutral`, with accessibility-only overrides.
- Screens migrate in this order: entry/auth, then the caregiver dashboard, then admin, then the parent screens.
- Other UI/UX plugins are turned off for this project (`.claude/settings.json`).
- The rule for future work is in `CLAUDE.md` under "UI: Astryx only".

## Theme: `care-neutral`

The source is `src/themes/care-neutral/careNeutralTheme.ts`. Rebuild it after any change with `npm run astryx -- theme build src/themes/care-neutral/careNeutralTheme.ts`.

| Change from Neutral | Why |
|---|---|
| Body text 16px (Neutral: 14px); smallest text 14px (Neutral: 13px) | Readable for older adults |
| Controls 44px; large controls 52px; small controls 40px | Touch targets |
| Checkbox, switch and radio rows at least 44px tall | Touch targets |
| 3px focus ring | Easier to see |
| Burmese falls back to Noto Sans Myanmar (`next/font`) | Figtree has no Myanmar letters |
| Accent (primary) colour is deep teal `#0F5E59` instead of Neutral's near-black | Owner decision: teal/green stays the primary colour |

**Primary colour: deep teal `#0F5E59`** (owner decision, 26 Nov 2026; white text on it is 7.6:1). It is set through `--color-accent` and its related tokens (`on-accent`, `accent-muted`, `text-accent`, `icon-accent`, the focus ring and the selected-state ring) in both themes. Other colours, radii, shadows and motion are Neutral's own. Figtree is loaded from `@astryxdesign/theme-neutral/fonts.css`, which is self-hosted.

**`care-large`** (`src/themes/care-large/`) is the same theme one step larger, for parent screens: 18px body text, 16px smallest text, 48px controls and 56px large controls. Parent screens nest it with `<Theme theme={themes["care-large"]}>`; `EntryPage large` does this for the connect and PIN screens.
- Astryx local themes must be self-contained, so it repeats care-neutral's overrides with larger values. Keep the two files in step.
- Rebuild it with `npm run astryx -- theme build src/themes/care-large/careLargeTheme.ts`.

## Wiring

- **`app/layers.css`** is imported first. It sets the cascade-layer order: `properties, reset, theme, base, astryx-base, astryx-theme, components, utilities`.
- **`app/providers.tsx`** wraps the app in `Theme` and in `LinkProvider` (next/link).
- **`app/ui/theme.css` `@layer base`** turns inheritance back on for `p`, `h1`–`h6` and `small`. Astryx's theme gives those elements their own colour and size, which breaks the legacy screens. This is temporary and is removed together with the legacy CSS (M6).
- **Tests** load Astryx components through `tests/helpers/astryx-fakes.mjs`:
  - `astryxModule(path)` supplies hook-free stand-ins that render native elements.
  - `nodes()` and `textOf()` walk a tree and expand those stand-ins.

## Status

| Milestone | Status | Commit |
|---|---|---|
| M0 Foundation: theme, fonts, providers, test helper, Astryx-only rule | done | `43590c7` |
| M1 Entry and auth screens | done | `56bba53` |
| M2 Dashboard frame and small sections | done | `cb89299` |
| M3 Dashboard large sections | done | (this commit) |
| M4 Administration; remove `admin.css` and `lesson-cms.css` (first: the two owner notes below) | to do | |
| M5 Parent shell, home, messages, medications | to do | |
| M6 Parent chat, Explore and games; remove `parent-chat.css`, `theme.css` and `icons.tsx` | to do | |
| M7 Acceptance: doctor, is-my-code-good review, audit, docs | to do | |

## M1 notes: entry and auth screens

- **Screens migrated:**
  - login
  - forgot, reset and link-invalid
  - caregiver access status and change password
  - parent connect, pairing link, install steps, PIN form and caregiver-signed-in notice
- **Frame:** `app/ui/entry-page.tsx` follows Astryx's `login` template: brand line, one centred `Card`, 16px gutter.
- **Password and PIN fields:** `app/ui/password-field.tsx` (`TextInput` plus a "Show password" or "Show PIN" checkbox) replaces `PasswordInput`.
- **Deleted:** `AuthShell`, `PasswordInput`, and their `cc-auth`/`cc-entry`/`cc-segmented`/`cc-password` CSS. The teal welcome panel and its marketing bullets are gone.
- **Wording changes (caregiver screens only):**
  - The mode switch reads "Log in / Sign up", because "Create account" was cut off at 320px.
  - Empty email and password fields now get a plain-language message: "Enter your email address and password." or "Enter your email address."
  - Reset password checks the 8-character minimum before it contacts the server.
  - Parent copy is unchanged.
- **Audit at 320, 390 and 1280px:**
  - axe (WCAG 2.1 AA plus best practice): 0 violations
  - no tap target under 44px; field boxes are 52px (caregiver) or 56px (parent)
  - no text under 14px (16px on parent screens)
  - no sideways scroll or truncation
- **Tests adapted (Astryx fallback in the loaders; behaviour assertions unchanged):** caregiver-login, change-password, administration (reset password), password-recovery, companion-pwa, companion-chat.

## M2 notes: caregiver dashboard frame and small sections

- **Frame:** `AppShell` with a `TopNav` that holds the brand and one icon-only account menu: Account settings (a `Dialog` with change password), Administration (administrators only) and Log out.
  - The planned `SideNav` people rail was dropped. With a limit of two people, a `SegmentedControl` of people plus an "Add person" button works the same way on phones and desktop; a drawer would hide the switch on phones.
  - The unread help-requests button (`Button` with a count `Badge`) sits beside the "People" heading.
  - Each person has a `TabList` of seven tabs with Lucide icons.
- **Sections migrated:**
  - About (`DateInput` for the date of birth), timezone (searchable `Selector`), medications, help requests (`List`, `ChatMessage`), companion access, photos switch and pairing QR.
  - Deleted: the old people rail, "Account settings" disclosure and `cc-*` markup of the dashboard frame.
- **Behaviour kept:** all handlers, state order, requests and copy. Differences:
  - Medication archive uses an `AlertDialog` instead of `window.confirm`.
  - Dates and times use `DateInput`/`TimeInput`, so the medication form checks the name and times itself now that native `required` is gone.
- **Left for later milestones:** the shared `PushToggle` and `MedicationHistory` still use legacy styling, because they are shared with the parent screens (M5). The three large sections (health, home, photos) are M3.
- **QR code:** stays pure black on white, as scanners need. This is the one intentional hex value in migrated files.
- **Tests adapted:**
  - caregiver-timezone: the searchable `Selector` replaces the datalist.
  - companion-qr: Astryx fallback and walker.
  - The fakes gained Selector, DateInput and TimeInput.
- **Audit at 390 and 1280px (About, Help requests, Medications, Companion access):** axe 0 violations, no tap target under 44px, no text under 14px, no sideways scroll.

## M3 notes: caregiver dashboard large sections

- **Sections migrated:**
  - Health & Healthcare: medical information, family doctor, specialists, pharmacy and emergency contacts.
  - Home & Services: three forms.
  - Reference Photos: a grid of photo cards, an add form with `FileInput`, and a share choice as a `RadioList`.
- **Pattern:** one `Card` per group, `FormLayout` columns capped at 640px, records as `List` rows with Edit and Remove buttons, loading as `Skeleton`, load errors as `Banner`, and `EmptyState`.
- **Behaviour kept:** every request, state and check. Differences:
  - Removing a contact, an emergency contact or a photo now asks first in an `AlertDialog`. Before, contacts were removed immediately and photos used the browser's `window.confirm`.
  - Native `required` is gone, so the forms check names themselves ("Enter a name for this entry.").
  - The hidden file input that the "Replace photo" buttons trigger stays as a raw `<input hidden>`: Astryx has no hidden-picker component.
- **`app/ui/states` stays until M6.** The dashboard no longer imports it, but the parent screens and the admin settings editor still do.
- **Tests:** home-services uses the Astryx fakes; no assertion changed.
- **Audit at 390 and 1280px with mock data (Health, Home, Photos):** axe 0 violations, no tap target under 44px, no text under 14px, no sideways scroll.

## Owner notes (25 Nov 2026)

- English only for now: Burmese is paused (strings and code are kept for later).
- Companion screens are used mostly on tablets and phones and should feel like a native app. This shapes M5 and M6.

## M4 tasks from the owner notes (to do first)

1. **English only for now.** Admin screens stay English only: no new Burmese strings, switches or tests, and no changes to existing Burmese fields, data or code (they return later).
2. **Native-app feel for companion screens (tablets and phones).**
   - Show the admin lesson preview in a phone/tablet-sized frame.
   - Write the "native-app pattern" for M5 and M6 here: a full-screen shell, safe-area insets, 48px+ targets, bottom sheets, no hover reliance, and the Astryx pieces to use (`BottomSheet`, `MobileNav`, `ChatLayout`, `AppShell` mobile behaviour).
