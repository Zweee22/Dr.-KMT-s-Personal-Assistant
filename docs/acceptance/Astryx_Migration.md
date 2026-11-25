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
| M0 Foundation: theme, fonts, providers, test helper, Astryx-only rule | done | – |
| M1 Entry and auth screens | to do | |
| M2 Dashboard frame and small sections | to do | |
| M3 Dashboard large sections; remove `app/ui/states` | to do | |
| M4 Administration; remove `admin.css` and `lesson-cms.css` | to do | |
| M5 Parent shell, home, messages, medications | to do | |
| M6 Parent chat, Explore and games; remove `parent-chat.css`, `theme.css` and `icons.tsx` | to do | |
| M7 Acceptance: doctor, is-my-code-good review, audit, docs | to do | |
