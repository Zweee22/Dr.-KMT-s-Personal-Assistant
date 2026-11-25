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

Colours, radii, shadows and motion are Neutral's own. Figtree is loaded from `@astryxdesign/theme-neutral/fonts.css`, which is self-hosted.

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
| M1 Entry and auth screens | done | (this commit) |
| M2 Dashboard frame and small sections | to do | |
| M3 Dashboard large sections; remove `app/ui/states` | to do | |
| M4 Administration; remove `admin.css` and `lesson-cms.css` | to do | |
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
