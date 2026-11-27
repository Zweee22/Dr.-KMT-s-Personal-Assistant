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

**Primary colour: deep teal `#0F5E59`** (owner decision, 26 Nov 2026; white text on it is 7.6:1). It is set through `--color-accent` and its related tokens (`on-accent`, `accent-muted`, `text-accent`, `icon-accent`, the focus ring and the selected-state ring) in both themes. The selected tab, selected side-nav item (with a soft teal background), selected segment and ghost buttons are teal too, through component overrides in both themes. Other colours, radii, shadows and motion are Neutral's own. Figtree is loaded from `@astryxdesign/theme-neutral/fonts.css`, which is self-hosted.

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
| M3 Dashboard large sections | done | `81f0e9b` |
| M4 Administration; remove `admin.css` and `lesson-cms.css` (first: the two owner notes below) | done | `2ce0c0c` |
| M5 Parent home tiles, messages, Ask my caregiver, medications, reference, logout, push | done (chat shell moves in M6) | (this commit) |
| M6a Card games, card viewer, explorer, card preview, reply renderer | done | `ee35bb0`, `64687b2` |
| M6b Explore lessons (explore, adaptive, visuals, listen, voice input) | done | (this commit) |
| M6c Chat shell (header, conversation, composer, dock) | replaced by the companion layout plan (`docs/Companion_Layout.md`, L1–L5) | |
| M6d Delete `parent-chat.css`, `theme.css`, `icons.tsx`, `app/ui/states`; Tailwind bridge | to do | |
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

## M4 notes: administration

- **Frame:** `AppShell` with a `SideNav` (Overview, Explore Lessons, User Management, Settings; the caregiver dashboard link and the signed-in email in the footer). On phones the shell turns the nav into a top bar with a menu button. `AdminPage` is the shared content column (1100px, padded). The access-denied page reuses `EntryPage`.
- **Screens migrated:**
  - Overview: `ClickableCard` stat tiles and a `List` of sections.
  - Explore index.
  - User management: a `List` of accounts with status `Token`s, `Pagination`, and a `Dialog` for account options.
  - Settings: five tabs with `Switch` rows, `NumberInput`, `Selector`, a pinned save bar in `LayoutFooter`, and a restore confirmation.
  - Lesson editor: `Card` per section and checkpoint, `FormLayout`, field errors through each field's `status`, `FileInput`, and `Collapsible` options.
- **Confirmations:** every `window.confirm` is now an `AlertDialog`. That covers account actions, restoring a settings version, leaving the editor with unsaved changes, publishing, replacing an existing draft and deleting a draft.
- **Deleted:** `admin.css`, `lesson-cms.css`, and the last `.light-app-shell` wrapper and rule (the dashboard and admin layouts, `globals.css` and `theme.css`).
- **Found by the real browser, not the fakes:** server pages (overview, explore index) cannot pass an icon component to Astryx's `Icon`; they use the named icons (`"chevronRight"`). Client components may pass Lucide icons.
- **Lesson preview:** shown inside a phone- or tablet-width frame with a Phone/Tablet switch. A one-rule `data-preview-frame` override in `parent-chat.css` (legacy, deleted in M6) turns the full-screen parent layout into a framed one.
- **Owner note 1 (English only):** nothing Burmese was added or changed. The lesson editor still offers its existing Burmese language option and data.
- **Tests:**
  - administration and explore-cms-ui keep every behaviour assertion.
  - Confirmations are now driven through the dialog.
  - Field errors are checked through the field's error status.
  - Checkpoint cards are found through the Astryx fakes.
  - The CSS-text and `.light-app-shell` markup tests were replaced by checks of the Astryx frame.
  - The fakes gained `AppShell`, `SideNav`, `List`/`ListItem`, `ClickableCard`, `Collapsible` and a `lucide-react` stub.
- **Audit at 390 and 1280px (settings ×4 tabs, users, explore, create, drafts, editor, preview):** axe 0 violations, no page errors, no text under 14px, no sideways scroll. Selector triggers measure 20px on the inner text, but the whole 44px control is clickable.
- **Not visually checked:** the Overview page, because it needs a real administrator session. Its markup is covered by a render test, and it uses the same components as the other pages.

## Native-app pattern for the companion screens (M5 and M6) — owner note 2

Parents use the companion mostly on **tablets and phones** and it should feel like a native app. Build the parent screens like this:

1. **One full-screen shell, no page chrome.** `AppShell height="fill"` (or a full-height `Layout`) with one scrolling content region; the header and bottom area stay fixed. No browser-style scrolling pages, no footers or cards-in-cards.
2. **Safe areas.** Pad the shell for the notch and home bar (`env(safe-area-inset-*)`, which `parent-chat.css` does today); keep the primary action reachable by thumb.
3. **Big touch targets.** The nested `care-large` theme already gives 18px text and 48px controls (56px for large buttons). Keep primary actions full width (`width="100%"`).
4. **Native patterns.** Prefer a `BottomSheet` over a centred `Dialog` for choices and "Ask my caregiver"; `ChatLayout` and `ChatComposer` for chat (with `ChatLayoutScrollButton` for "Go to latest messages"); `MobileNav` or a bottom bar for navigation; large `ClickableCard` tiles for the home menu.
5. **No hover.** Nothing may need hover; use press states only. Respect reduced motion.
6. **Test at phone and tablet sizes first** (390 and 820px, portrait and landscape), then desktop.

## M5 notes: parent screens (touch-first, English only)

- **Parent theme:** `app/companion/layout.tsx` wraps every companion route in `ParentTheme`, the nested `care-large` theme (18px text, 48px controls, 56px large buttons).
- **Screens migrated:**
  - Home tiles: large `ClickableCard`s with a teal icon, one label and a chevron. The tinted icon circles are gone. The unread-messages banner is an Astryx `Banner`.
  - Messages from my caregiver: a `List` of conversations and a `ChatMessage` thread.
  - Ask my caregiver: a `BottomSheet`, the native-app pattern.
  - Medications: the page frame `ParentPage` (title bar and one scrolling column, with `banner` and `main` landmarks) and `medication-history` with large report buttons. The caregiver-side time review uses an `AlertDialog` instead of `window.confirm`.
  - Health and Home information: `MetadataList` in cards.
  - Logout menu: a `DropdownMenu` and a confirmation `AlertDialog`, replacing the native `details` and `dialog` workarounds.
  - The shared notification toggle, the "notifications blocked" help and the offline banner.
- **English only (owner, 26 Nov 2026):** `lib/companion-ui-language.ts` forces the companion's own wording to English for every profile. To bring Burmese back later, set `COMPANION_UI_LANGUAGE` to `null`. The Burmese strings and code are untouched. AI chat replies still follow each profile's language.
- **Kept for M6 on purpose:** the chat shell in `assistant-client.tsx` (header, floating Ask button, conversation, composer) and the lesson and game screens. Many tests assert their legacy class names and CSS text, so they are rebuilt together with `parent-chat.css`.
- **Tests:**
  - companion-logout: the UI tests were rewritten around the menu and the confirmation dialog.
  - The server-side logout tests are unchanged.
  - medication-acknowledgments keeps every behaviour assertion; the large buttons are checked as Astryx `size="lg"`.
  - The learner, reference and state-kit tests use the Astryx fakes.
  - New: companion-ui-language.
- **Audit at 390px (phone) and 820px (tablet), with mock data:**
  - Screens covered: home, messages, health information, medications, the logout menu.
  - Results: axe 0 violations, no text under 16px, no sideways scroll.
  - The tile "buttons" measured at 1px are each card's invisible click layer; the whole card is the tap target.

## M6a notes: card games and card components (branch `design/astryx-m6`, from the merged `main`)

- Migrated: `CardLearningGame` (topics, explore cards, arrange puzzle), `CardImageViewer` (a zoomable `Lightbox` instead of a native dialog), `LearningExplorer`, `LearningCardPreview` and `LearningReply` (keeps its safe parser; renders `Heading`/`Text`/`List`).
- Raw elements kept on purpose: the arrange-puzzle slots are `<button>` elements holding card images, because Astryx has no image-slot control. They use Tailwind width utilities only.
- Tests: class-name hooks became data attributes (`data-game-topics`, `data-game-card`, `data-game-arrangement`, `data-topic-list`, `data-card-list`). The viewer test now checks the lightbox. Every behaviour assertion is kept.
- Checked in the browser at 390 and 820px: axe 0, no sideways scroll.

## M6b notes: Explore lessons

- Migrated: `Explore` (task form, suggestions, saved guides, step reader, end of guide), `ExploreAdaptive`, `ExploreVisual`, `ExploreNoResults`, `GenerationProgress`, `StepListen`, `VoiceInput` and `CaregiverStepPhoto`.
- Raw elements kept on purpose: two `<span lang>` wrappers (the guide title and saved-guide titles). Astryx's `Text` leaves out `lang`, and screen readers need it to read Burmese titles.
- Still uses `app/ui/states`: `VoiceInput` imports `PermissionHelp`. It moves when `app/ui/states` is deleted (M6d).
- Tests: class-name hooks became data attributes (`data-explore-instruction`, `data-explore-safety`, `data-explore-visual`, `data-adaptive-bubble`, `data-saved-list`), and `explore-session` loads the Astryx fakes. Every behaviour assertion is kept.
- Checked in the browser (local preview route, faked API data) at 390 and 820px, through task, generating, step 1, step 2 and end of guide: axe 0, no sideways scroll, every control at least 48px tall.
- **Found:** on touch screens under 1024px, the built `care-large` theme fell back to a 16px body size (Astryx's touch type scale), on every parent screen, not only Explore. Fixed in the theme in the next commit.
  - **Fix:** `care-large` repeats Neutral's touch rule (coarse pointer, below 1024px) with an 18px base, so phones and tablets keep 18px text. Re-checked with touch emulation at 390 and 820px: no text under 18px on home or any Explore state, axe 0.
  - Saved-guide rows: the visible open button is 28px tall, but `ListItem`'s invisible-button pattern makes the whole 72px row the tap target (checked with a tap at the row's top edge).

### What is left in M6
- **M6c chat shell** (`assistant-client.tsx`): `companion-chat`, `learner-experience` and `companion-history` assert its class names, its hook order and the history-scroll source order.
- **M6d** deletes the legacy files once nothing uses them.
