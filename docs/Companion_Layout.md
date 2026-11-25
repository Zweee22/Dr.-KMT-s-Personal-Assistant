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
| Ask a Question | The sidebar's primary button | A **full-width button pinned at the bottom** of every screen except the chat itself | `LayoutFooter` (below 1024px only) |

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
| L2 | Inner screens: one back pattern (Explore lesson, game topic, message thread), rows instead of grey buttons, titles without focus boxes; health, home and messages screens composed as sections and rows | Same checks, plus a walk through every inner screen |
| L3 | Chat in the shell (was M6c): conversation column, composer pinned at the bottom, photo and voice | Send, history scroll, photo and voice work in both views |
| L4 | Delete legacy files (was M6d): `parent-chat.css`, `theme.css`, `icons.tsx`, `app/ui/states` | No legacy CSS imported; `astryx doctor` and the is-my-code-good review pass |
| L5 | Acceptance (was M7) | Acceptance record in `docs/acceptance/` |
