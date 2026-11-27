# Companion layout: two views (approved 25 Nov 2026)

Owner decision (25 Nov 2026): the parent (companion) screens after login stop being one narrow column on every device.

- **Laptop and larger (1024px and up):** a normal web app that uses the full width.
- **Tablet, phone and smaller (below 1024px):** a typical native-app structure: an app bar, a menu drawer and a bottom action.

Prototype (local only, not committed): `app/zz-preview/shell/` → http://localhost:3100/zz-preview/shell

## 1. Responsive contract

| Region | Laptop (≥ 1024px) | Tablet and phone (< 1024px) | Mechanism |
|---|---|---|---|
| Navigation | Permanent left sidebar: app name, parent's name, **Ask a Question** (primary button), Home, Explore, Games, My Health, My Home, Messages (unread count), Log out at the bottom | Same items in a slide-out **drawer**, opened from the app bar's menu button | `AppShell sideNav={<SideNav/>} mobileNav={{ breakpoint: "lg", hasToggle: false }}`; drawer is generated from the same `SideNav` |
| App bar | None | `TopNav`: **menu button + screen title** on the 6 main screens; **back arrow + title** on inner screens (a lesson, a game topic, a message thread) | `TopNav` + `MobileNavToggle`, shown with `useMediaQuery("(min-width: 1024px)")` |
| Page title | `LayoutHeader` above the content: title (and a back arrow on inner screens); on Home, the greeting | In the app bar; on Home, the greeting | `Layout header` |
| Content | Full width of the content area. Home tiles: up to 3 per row. Reading screens (health, home, lessons, messages, chat): a 760px column | Full width with 20px side padding. Tiles: 2 per row on tablets, 1 on phones | `Layout contentWidth`, `Grid columns={{ minWidth: 300, max: 3 }}` |
| Ask a Question | The sidebar's primary button | A **floating raised button** at the bottom right (owner, 25 Nov 2026), above the content; screens keep room under it | `Button elevation="med"` with token-backed `fixed` utilities (below 1024px only) |

The 1024px point is the same one where the theme switches to the touch-screen text sizes, so "touch device" and "native layout" always change together.

## 2. Screen rules (both views)

- **One back pattern.** The 6 main screens are reached from the menu and have no back button. Only inner screens have a back arrow, and it goes one level up (lesson → Explore, topic → Games, thread → Messages). The old per-screen "← Learning Home" buttons, links and home icons are removed.
- **Lists are rows, not grey buttons.** Things you open (saved guides, game topics, medicines, threads) are `List` rows with a chevron. Buttons are only for actions (Send, Next Step, Try again).
- **Tiles:** icon, bold label, one-line description, then the chevron (and a count badge) pushed to the right edge.
- **No focus box on titles.** Titles still receive focus after navigation for screen readers, but without the visible teal outline box.
- **Sizes:** unchanged. 18px text and 48px controls (the `care-large` theme), 56px for large buttons. Safe-area insets come from `AppShell`.
- **English only** on parent screens for now; the Burmese code paths stay untouched.

## 3. Owner decisions (25 Nov 2026)

1. **Background:** warm cream page background and warm-grey navigation, set once in the `care-large` theme (replaces the cream from the legacy `theme.css`).
2. **Home title on tablets and phones:** the app bar shows the greeting ("Hello, Daw Mya!"); the page starts with "What would you like to do?" and the tiles. On laptops the greeting is the page title.

## 4. Milestones (replace M6c and M6d; each ends working, tested and committed)

| # | What | Done when |
|---|---|---|
| L1 | `CompanionShell` component (sidebar / app bar / drawer / pinned Ask) wraps the existing screens in `assistant-client.tsx`; new home tiles. Old headers and the floating dock are removed. | Every screen reachable from the sidebar and the drawer at 1280, 820 and 390px; tests updated; axe 0 |
| L2 | Inner screens, each from its Astryx template (section 6): one back pattern (Explore lesson, game topic, message thread), rows instead of grey buttons, titles without focus boxes; health, home and messages screens composed as sections and rows | Same checks, plus a walk through every inner screen |
| L3 | Chat in the shell (was M6c), from the AI Chat Conversation template (section 6): conversation column, composer pinned at the bottom, photo and voice | Send, history scroll, photo and voice work in both views |
| L4 | Delete legacy files (was M6d): `parent-chat.css`, `theme.css`, `icons.tsx`, `app/ui/states` | No legacy CSS imported; `astryx doctor` and the is-my-code-good review pass |
| L5 | Acceptance (was M7) | Acceptance record in `docs/acceptance/` |

## 5. Status

| # | Status | Commit |
|---|---|---|
| L1 | done | (this commit) |
| L2a Games (grid tiles, back arrow from `CompanionBack`) | done | (this commit) |
| L2b Messages (two panes), My Health, My Home | done | (this commit) |
| L2c Explore ask screen and lesson steps | done | (this commit) |
| L3 Chat on the AI Chat template | done | (this commit) |
| L4–L5 | to do | |

L2 (all inner screens from their templates) and L3 (the chat) are complete; next is L4, deleting the legacy files.

### L1 notes

- **New:** `app/assistant/companion-shell.tsx` (`AppShell` + `SideNav` / `MobileNav` drawer + `TopNav` app bar + pinned Ask). `assistant-client.tsx` wraps the parent screens in it; the caregiver mode keeps its own page frame.
- **Navigation:** sidebar and drawer reach Learning Home, Explore, Games, My Health, My Home and Messages (each only when its feature switch is on). Choosing the screen you are already on does nothing, so an open lesson is never restarted. The chat is an inner screen: its back arrow returns to the lesson, game or Home it came from (the old "← …" button logic, unchanged).
- **Ask a Question:** sidebar button (laptop) or a floating raised button at the bottom right (tablet/phone; owner change after review, replacing the pinned bar). Hidden in the chat and, as before, during Explore lessons.
- **Removed:** the old parent header (greeting + log-out icon), the "← Learning Home" header button and the floating Ask dock, with their CSS. Log out is now the last sidebar/drawer row (`CompanionLogout asNavItem`, same confirmation dialog).
- **Home tiles:** one-line description under each label, chevron (and count) at the right edge, up to 3 per row. My Home uses a sofa icon so it is not confused with Home.
- **Theme (`care-large`):** cream page (`--color-background-body`), warm-grey sidebar and app bar.
- **Copy:** new keys `appName`, `menu`, `messages`, `messagesNav`. The English `exploreDetail` now describes Explore ("Step-by-step help with apps and your phone."); its Burmese text still describes the old card browser and needs review when Burmese returns. Burmese `menu` falls back to English.
- **Legacy CSS:** `parent-chat.css` no longer pins the parent app to the full screen; it fills the shell's content area (the file goes in L4).
- **Known until L2:** inner screens (Explore, Games) still have their own old back controls; on tablets and phones a screen title appears both in the app bar and on the page; grey "Medications" / "Use the card browser" buttons.
- **Checked in the browser** (local preview, faked API data) at 1280, 820 and 390px: home, drawer, games, health, messages, explore, chat and back from chat. axe 0, no sideways scroll; the only sub-44px elements are the hidden skip link and the invisible full-card buttons of clickable cards.

### L1 review fixes (ponytail review, 25 Nov 2026)

- **Menu never discards a lesson:** from the chat, "Explore" (or "Games") returns to the lesson (or game) the chat was opened from, instead of restarting it. Leaving Explore by the menu marks its history entry as Home, so the first Back press is not wasted.
- **Layout switch is CSS, not a script hook:** the two views are both in the markup and `lg:` classes (1024px) pick one, so the server's first paint is already right on laptops and on phones (checked with JavaScript turned off). Sidebar Ask is `hidden lg:inline-flex`; floating Ask is `lg:hidden`; the app bar and the laptop page header are hidden below/above 1024px.
- **iPhone keyboard:** the chat section now keeps its bottom above the keyboard (`--keyboard-inset`, from the visual viewport). Checked with a simulated 300px keyboard (composer moves up 300px and returns). **Still to check on a real iPhone/iPad.**
- **Tests:** `tests/companion-shell.test.mjs` renders the real shell (Ask buttons, app bar, back arrow, laptop header, menu rows, no script hook).
- Floating Ask sits 40px from the bottom (clears the iPhone home indicator).
- Open (nice to have): the navigation text outside the screen is not tagged with the page language (matters when Burmese returns).

## 6. Astryx templates per screen (owner, 25 Nov 2026)

Rule: every screen starts from the closest Astryx template (`npx astryx build "<idea>"`, then `npx astryx template <name> --type page --skeleton`). Keep the template's frame, gaps and padding; replace the content. Components outside the template come from `npx astryx component <Name>`.

| Screen | Template (CLI name) | What we take from it | Milestone |
|---|---|---|---|
| Frame (sidebar, app bar, drawer) | Side Nav (`shell-side-nav`) and the `AppShellTopNavWithSideNav` / `MobileNav` blocks | `AppShell` + `SideNav` + `MobileNav` (done in L1) | L1 |
| Home tiles | Card Grid (`library`) / Documentation Catalog | `Grid columns={{ minWidth }}` of `ClickableCard` tiles, one heading, one lead | L2 |
| Games (topics, cards) | Card Grid (`library`) | topic cards in a reflowing grid; the card list as rows | L2 |
| Messages from my caregiver | Inbox Table (`table-inbox`) | laptop: list + reading pane side by side; tablet/phone: list, then the thread as an inner screen | L2 |
| My Health / My Home | Settings Form (`settings-form`) / grouped rows | sections stacked in order; each group a titled `List`, not a Card per row | L2 |
| Explore: ask screen | AI Chat Landing (`ai-chat-landing`) | one `ChatComposer` with `ChatDictationButton` (voice), suggestion `ClickableCard`s ("Try a task"), saved guides below | L2 |
| Explore: lesson steps | Form Wizard (`form-wizard`) | `Stepper`/`Step` progress track above one step panel; Back and Next in the footer | L2 |
| Chat | AI Chat Conversation (`ai-chat`) | `ChatLayout` + `ChatMessageList` + `ChatMessage`/`ChatMessageBubble` + `ChatComposer` (photo in `headerActions`, selected photo in `drawer`, voice in `sendActions`, errors in `status`) | L3 |

Risks to handle in L3 (the chat carries the most behaviour): "View earlier messages" paging and scroll position restore, the "Latest messages" button (`ChatLayout scrollButton`), the optimistic send/retry/uncertain states, saved reference photos, and the history tests that read `[data-conversation]`.

### L2a notes (Games)

- **Back arrow API:** an inner screen renders `<CompanionBack label title onClick/>` (`app/assistant/companion-back.tsx`); the shell shows it (app bar on tablets/phones, page header on laptops) and uses `title` as the screen title. Unmounting clears it. A screen that stays mounted while hidden (Games, Explore) must pass `active` so it registers nothing while another screen shows.
- **Games:** topics and "Use the card browser" are one grid of `ClickableCard` tiles (Card Grid template). The grey button and the in-page "Home" button are gone. Topic, arrangement stage, card browser, browser topic and card detail all use `CompanionBack`.
- **Titles:** on a main screen the in-page heading shows on laptops only (`max-lg:sr-only`: the app bar has the title on phones). On an inner screen the shell shows the title, so the in-page heading is screen-reader only (`sr-only`) and still the focus target.
- **Checked in the browser** at 1280, 820 and 390px (Games, topic, back, card browser, leave and return): axe 0, no sideways scroll, no stale back arrow.

### L2b notes (Messages, My Health, My Home)

- **Messages (Inbox template):** laptop: the list (24rem) beside the open message, with "Choose a message to read it." until one is open; tablet/phone: one pane at a time, and the open message gets the app-bar back arrow ("All messages") titled with the lesson. CSS (`lg:`) picks the pane. The list marks the open message (`isSelected`).
- **`CompanionBack mobileOnly`:** a detail view that sits beside its list on laptops registers its back arrow for tablets and phones only (no laptop page header or arrow).
- **My Health / My Home (Settings template pattern):** one titled section per group in a reflowing grid (`Grid minWidth 320, max 2`), with plain rows (`MetadataList`) instead of a Card per group; "Medications" is a row with a chevron instead of a grey button. Content width 1100 on laptops for Home, Messages, My Health and My Home; 760 elsewhere.
- **Burmese:** one new string (`choose`) added to `docs/Stage2_Burmese_Review.md`.
- **Checked in the browser** at 1280, 820 and 390px (messages list, open message, back, My Health, My Home): axe 0, no sideways scroll.

### L2c notes (Explore)

- **Ask screen (AI Chat Landing):** the headline, one `ChatComposer` (input that grows to 4 rows, **Speak** in `sendActions`, the explicit **Show Me How** button as `sendButton`; Enter on a keyboard also sends), "Try a task" suggestions as a reflowing grid of muted `ClickableCard`s (tapping one starts the lesson, as before), then saved guides as rows. The composer comes first, then the suggestions (the template's order).
- **Lesson (Form Wizard progress):** the in-page "Home" icon and "Back to Explore" button are gone. The shell shows the back arrow ("Back to Explore", titled with the lesson). The step reader adds a progress bar above the step (the text counter stays for screen readers and the adaptive reader already had one). Save stays in the page.
- **Adaptive lessons:** "Leave lesson" is the shell's back arrow (titled with the lesson). The admin preview (no shell) keeps its own button.
- **Ask a Question stays hidden during Explore**, as before.
- **Tests:** `astryx-fakes.mjs` now fakes `ChatComposer`/`ChatComposerInput` and gives `<CompanionBack/>` a plain element; the Explore tests submit with the composer's send button and leave lessons with the back arrow. Every behaviour assertion is kept; the "suggestions before submit" order assertion now follows the template (composer first).
- **Checked in the browser** at 1280, 820 and 390px (ask, type, Show Me How, lesson, back, suggestion tile): axe 0, no sideways scroll, one `#explore-task`.

### L2 verification pass (25 Nov 2026)

Run after L2, on the local preview with fake server data (the real components), at 1280, 820 and 390px, with the browser console captured:

- **Console:** no errors or warnings on Games, My Health, My Home, Messages, Explore, a lesson and the chat (hydration included).
- **Found and fixed:** (1) the card browser topic tiles (an M6a layout) still had the arrow mid-tile: now the same grid tiles as Games; (2) a teal box around headings that receive focus from code (a legacy global `:focus-visible` rule in `app/ui/theme.css`): headings with `tabindex="-1"` show no box, real controls keep their 3px ring (removed with the file in L4); (3) the adaptive lesson showed its title twice (shell header and a page line): the page line is screen-reader-only in the shell; (4) the Messages screen crashed on a 200 reply without a `threads` list: it now shows the load error (with a test).
- **Adaptive lesson (seeded in sessionStorage with a fake lesson):** the shell shows the lesson title and "Leave lesson" arrow; no in-page duplicate; "Yes" opens the help popup; "Leave lesson" returns to the ask screen and clears the saved lesson. A lesson restored on page load shows the back arrow, not the menu button, until you leave it.
- **Not checked:** the admin lesson preview (needs the full CMS server flow; its code path is unchanged except that it keeps its own "Leave lesson" button), a real iPhone/iPad keyboard, Burmese rendering, and the real signed-in app (needs a real parent PIN on the shared live database).
- **Seen in the dev log, not caused by L1/L2:** on the real session `GET /api/companion/help` and `/help/unread` return 503 ("Messages are unavailable right now", a database read error in the Stage 2 help tables on this local setup). No API or database file was changed.

### L3 notes (chat on the Astryx AI Chat template)

- **Decision (owner, 25 Nov 2026):** the full template (`ChatLayout`) rather than the template's parts on our own scroll box.
- **New `app/assistant/learner-chat.tsx`** (the parent's chat only; the caregiver's chat keeps its markup): `ChatLayout` (scroll box, "scroll to latest" button, keyboard) + `ChatMessageList` / `ChatMessage` / `ChatMessageBubble` + `ChatComposer` (question box in the template's input, **Photo** in `headerActions`, **Speak** in `sendActions`, the explicit **Send** button as `sendButton`, the selected photo, errors, draft notice and the retry/check panel in the `drawer`). The chat is mounted only while open.
- **Measured before building (test page, 390px):** `ChatLayout` opens at the newest message when it sits in a full-height box, but its own "load earlier on scroll" (`scrollToTopAction`) did not keep the reading place and chain-loaded the whole history. So **"View earlier messages" stays an explicit button** (as today), and `assistant-client` keeps the reading place with the existing `restorePrependedScroll`, finding the layout's scroll box by its `.astryx-chat-layout` class. Passing `scrollRef` switches the component to an outside-scroll mode (opens at the top): do not use it.
- **Behaviour changes for parents:** Enter on a physical keyboard now sends (the template's input; touch keyboards show a "send" key); the parent's own messages have a soft teal tint (theme: `chat-message-bubble` `sender:user`); "Speak, review your words, then tap Send." is a centred notice at the end of the conversation (it overlapped the buttons on phones inside the composer).
- **Removed:** the client's scroll-geometry effect and "Latest messages" code, the old composer/conversation markup, and 45 legacy rules in `parent-chat.css` that only styled it. The `--keyboard-inset` padding does not apply to the chat (the layout handles the keyboard).
- **Tests:** `tests/learner-chat.test.mjs` (8 tests) covers messages, history paging button, composer, blocking rules, retry/check/keep, errors, photos and status bubbles; the client tests read `LearnerChat`'s props (send, retry, draft, history paging, positioning, prepend restore). The old "Latest messages / geometry" test is replaced by a check that the client has none of that code.
- **Checked in the browser** (fake server: two history pages, delayed reply and photo, a failing send) at 1280 and 390px: opens at the newest message (also when opened while history is still loading), earlier messages keep the reading place exactly (a tracked message stays at the same y), send shows the message at once then the reply, photo preview and Remove, failed send then Retry delivers, scroll-to-latest button returns to the newest, a late reference photo does not move the view, simulated 300px keyboard keeps Send above it, back arrow returns Home; axe 0, no sideways scroll, console clean (apart from the failing send injected on purpose). The caregiver chat was checked too (history, send, reply, axe 0).
- **Not checked:** a real iPhone/iPad keyboard and the real signed-in app (needs a real PIN on the shared live database).

## 7. Laptop / big-screen redesign (owner, 25 Nov 2026)

Feedback after L3: the laptop view (sidebar, small grey text) "is not familiar for older people". Owner choices: the sidebar menu pattern, text and icons too small, and main actions not obvious are the problems; **top bar + big home screen**; **much bigger text and buttons**.

For 1024px and up (tablets and phones keep the app bar, drawer and floating Ask):
- **No sidebar.** A wide top bar: app name and the person's name on the left; three big labelled buttons on the right: **Home**, **Ask a Question**, **Log out**. Always visible, always in the same place.
- **Home** is a big, centred grid of large tiles (large icon, bold label, one line of help).
- **Every other screen** has a big labelled **"← Back to Home"** button at the top (an inner level, such as a lesson or a game topic, shows "← Back to Explore" etc. instead).
- **Sizes (theme, from 1024px):** 22px body text, 60px controls (68px for large buttons), darker secondary text and heavier headings.

### Section 7 done (laptop redesign)

- **Shell:** no sidebar on any size. Laptops: `TopNav` with app name and person, and three big labelled buttons (Home, Ask a Question, Log out; Ask is hidden in the chat). Every screen but Home gets a big labelled "← Back to Home" button; inner screens show "← Back to <parent>" and their title. Tablets/phones unchanged (app bar, drawer, floating Ask); the drawer is now custom content and closes after a choice (`DrawerItem` + `useAppShellMobile().closeMobileNav`).
- **Theme (`care-large`, from 1024px):** 22px body text, 52/60/68px controls, 20px supporting text, near-black secondary text, bold headings at every level, an 88px top bar.
- **Screens:** home and Messages tile icons are 56px on laptops; content up to 1200px; Explore's ask screen capped at 900px with white suggestion tiles; "Medications" on My Health is a big tile (was a 32px row).
- **English only:** no new Burmese strings (`backHome`, `homeShort` and the messages prompt are English in both copies).
- **Checked in the browser** at 1440 and 1920 (every menu page and inner page), plus the earlier 1280/820/390 flows: axe 0, no sideways scroll, console clean, smallest laptop text 22px.

## 8. Stitch redesign: bottom bar and new Home (owner, 2026-11-26)

- **Phone and tablet (<1024px):** slim top bar (heart + app name + Log out; inner screens: back arrow + screen title), and a **bottom bar: Home · Ask · Explore · Messages**. The drawer, menu button and floating Ask button are gone. Games, My Health and My Home stay as Home tiles.
- **Laptop (>=1024px):** unchanged top bar (Home / Ask a Question / Log out); Home gets a footer line.
- **Home:** "Good morning/afternoon/evening" + greeting + date chip (set after load from the device clock), Caregiver update card (Open button) when there are replies, teal "Ask a Question" card (Type / Speak / Photo chips, opens the chat), tiles with icon squares. Colours stay on the teal theme, not Stitch's blue.
- **Not done:** an unread badge on the bottom bar's Messages item (the Home card and tile show it); the Stitch footer links (no Privacy/Terms/Support pages exist).
- **Checked in a browser** (390, 820, 1440 px): no sideways scroll, axe clean on Home, Ask, Explore. Not checked: real phone keyboard with the bottom bar, real signed-in account.

## 9. Exact Stitch look (owner, 2026-11-26)

Owner asked for the Stitch design exactly (colours, text, sizes, layout, style), **including Stitch's small text sizes**
(overrides the earlier 18px/22px parent rule and the "much bigger" laptop decision). Teal stays instead of blue; our own
logo (`app/companion-logo.tsx`) instead of Stitch's.
- **Theme (care-large):** page `#F5F5F7`, text `#1D1D1F`, hairline borders `#E5E5EA`, Inter (@fontsource), 16px base,
  44/48px controls, pill buttons, 24px card corners, white top bar with a hairline. Secondary text `#6E6E73` instead of
  Stitch's `#86868B`, which fails contrast (3.3:1); `#6E6E73` passes (4.6:1).
- **Laptop top bar:** logo + app name; the parent's name chip and a black Log out pill (no Home / Ask buttons, as on Stitch).
- **Home:** exact Stitch layout per size (phones: dark Ask card with three tiles, sun badge, one-line tiles; laptops:
  "GOOD MORNING", date chip, white Ask card with "AI Helper" tag, tall tiles in 3 columns, Messages two columns wide, footer).
- **Scrolling on laptops:** the scroll area now spans the whole window (scrollbar at the window edge); the 1024px column
  is set on the content inside it (`*:max-w-5xl`), and the top bar, back button and content share the same edge.
- **Legacy:** removed the cream background and 18px font from `parent-chat.css`'s root rule.
- **Checked** (390 and 1280px): every main page, axe clean, no sideways scroll. Not checked: real phone, signed-in account.

## 10. Featured lessons on the laptop Home (owner, 2026-11-26)

- The laptop **Ask a Question** area is now a white card with an "Ask AI for help" button and, below it, **Featured lessons**: the 3 newest published Explore lessons (one per lesson, newest edition), so parents can start a lesson without opening Explore first. "See all lessons" opens Explore. Phones/tablets keep the dark Ask card (no lessons list; nothing is fetched there).
- **Source:** new read-only `GET /api/companion/explore/featured` (`lib/explore-featured.ts`): newest rows of `explore_lesson_editions` that a parent could open now (valid, media reviewed, not past review date, has a matching request/alias to start it). If fewer than 3, the built-in lessons (Maps, Translate; English only) fill the rest. No database change.
- **Tap = start straight away:** Home stores the lesson's request (`lib/explore-start.ts`), opens a fresh Explore, which takes it once and runs it exactly as if typed (same published-lesson routing and saved-guide handling).
- Later option (not built): an admin "Featured" tick in the lesson CMS, which needs a migration.
- **Update (2026-11-26):** the Ask area is one compact white card on every screen size (title, one line, "Ask AI for help" button, then the task cards in solid teal, no icons; one column on phones, three on laptops). Task cards show skeleton placeholders while loading. The dark phone Ask card and the Type/Speak/Photo chips were removed.
- **Two AI areas (owner, 2026-11-26):** Ask a Question = a conversation (any question, photo, voice); Explore = structured step-by-step guides (the same guide shape for ready-made and AI-written lessons). Labels now say so ("Chat with the AI about anything…" / "Step-by-step help"). When Explore cannot make a guide (no result, or a general error but not the daily-limit or disconnected errors), **"Ask the AI instead"** opens the chat with the question typed in for review (nothing is sent; an existing draft is kept). No new AI calls.
