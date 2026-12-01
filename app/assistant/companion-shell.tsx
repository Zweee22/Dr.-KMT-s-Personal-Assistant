"use client";

// The parent (companion) frame after login, in the portal's learner scale (DESIGN.md). Navigation model unchanged
// (docs/Companion_Layout.md, owner decisions 2026-11-25/26):
//   >= 1024px (laptop): a top bar (logo and app name; account menu and Log out); inner screens get a big
//                       "← Back …" button and title above the content. No sidebar.
//   <  1024px (tablet, phone): a slim top bar (logo and name, or a back arrow and the screen title on inner screens)
//                       and a fixed bottom bar with the main places.
// The two views are switched by CSS (1024px), not by a script hook: both are in the markup, one is display:none.
import type { LucideIcon } from "lucide-react";
import CompanionLogo from "@/app/companion-logo";
import { ArrowLeft, CardsGlyph, CompassGlyph, HouseGlyph, MailGlyph, MessageGlyph, UserGlyph } from "@/app/ui/portal/line-art";
import { useCompanionBackValue, type CompanionBackAction } from "./companion-back";

/** `wideOnly`: shown in the laptop top nav but not in the phone bottom bar (which keeps at most five places). */
export type CompanionNavItem = { id: string; label: string; icon: LucideIcon; wideOnly?: boolean };

/** Bottom-bar glyphs in the logo's hand; unknown places fall back to the item's own icon. */
const glyphs: Record<string, (props: { className?: string }) => React.ReactElement> = {
  home: HouseGlyph, chat: MessageGlyph, explore: CompassGlyph, messages: MailGlyph, cards: CardsGlyph, info: UserGlyph,
};

export default function CompanionShell({ appName, menuLabel, items, current, onSelect, title: screenTitle, hasWideHeader = false, back: backProp, homeBack, accountMenu, accountMenuSmall, children }: {
  appName: string;
  /** Name of the bottom bar for screen readers (it must differ from the top bar's name). */
  menuLabel: string;
  /** The bottom bar on tablets and phones (a few main places). `current` may match none of them (e.g. My Health). */
  items: CompanionNavItem[]; current: string; onSelect: (id: string) => void;
  /** Screen title: in the top bar on inner screens of tablets and phones; on laptops in a page header when `hasWideHeader` or `back` is set. */
  title: string;
  hasWideHeader?: boolean;
  /** Inner screens: a back arrow replaces the app name. A screen can also register one with <CompanionBack/>. */
  back?: NonNullable<CompanionBackAction>;
  /** Laptop only: the big "← Back to Home" button on screens outside the top nav (e.g. My Health) with no back arrow of their own. */
  homeBack?: { label: string; onClick: () => void };
  /** The account menu (who is signed in, Medications, Log out with its confirmation). Laptop: avatar, name and ▾;
   *  phone: avatar only. Log out lives here, not as a big button: a parent needs the PIN again to come back. */
  accountMenu: React.ReactNode;
  accountMenuSmall: React.ReactNode;
  children: React.ReactNode;
}) {
  const registeredBack = useCompanionBackValue();
  const back = backProp ?? registeredBack;
  const title = registeredBack?.title ?? screenTitle;
  // Laptop page header: for an inner screen with a back arrow (not for "mobileOnly" detail views, which sit beside their list).
  const hasWideBack = Boolean(back && !back.mobileOnly);
  const wideBack = hasWideBack && back ? { label: back.label, onClick: back.onClick } : !items.some(item => item.id === current) ? homeBack : undefined;
  // Laptop title: screens a top-nav place opens with a back button (Ask from a lesson) need no title — the nav shows
  // where you are. Screens that register their own back (a lesson: its name) and places outside the nav keep it.
  const showWideTitle = hasWideHeader || (hasWideBack && (Boolean(registeredBack) || !items.some(item => item.id === current)));
  const logo = <CompanionLogo className="pt-art" />;

  return (
    <div className="pt-page is-learner pt-companion">
      {/* Laptops: logo and app name on the left; the account menu and Log out on the right. */}
      <header className="pt-cbar is-wide" data-companion-bar="wide">
        <span className="pt-brand">{logo}<span role="heading" aria-level={current === "home" || showWideTitle ? 2 : 1}>{appName}</span></span>
        <nav className="pt-nav pt-cnav" aria-label={`${menuLabel} (${appName})`} data-companion-wide-nav>
          {items.map(item => <button key={item.id} type="button" aria-current={current === item.id ? "page" : undefined} onClick={() => onSelect(item.id)}>{item.label}</button>)}
        </nav>
        <div className="pt-cbar-end">{accountMenu}</div>
      </header>
      {/* Tablets and phones: logo and name with Log out; inner screens show a back arrow and the screen title. */}
      <header className="pt-cbar is-narrow" data-companion-bar="narrow">
        {back
          ? <button type="button" className="pt-cback" aria-label={back.label} onClick={back.onClick} data-companion-back><ArrowLeft /></button>
          : <span className="pt-brand">{logo}</span>}
        <span className="pt-cbar-title" role="heading" aria-level={back || current !== "home" ? 1 : 2}>{back ? title : appName}</span>
        <div className="pt-cbar-end">{accountMenuSmall}</div>
      </header>
      <div className="pt-wrap">
        {(wideBack || hasWideHeader) && <div className="pt-cwide-head" data-companion-wide-header>
          {wideBack && <button type="button" className="pt-btn is-ghost" onClick={wideBack.onClick} data-companion-back><ArrowLeft />{wideBack.label}</button>}
          {showWideTitle && <h1 className="pt-h1">{title}</h1>}
        </div>}
        <main className="pt-cmain">{children}</main>
      </div>
      {/* Tablets and phones: the bottom bar, always visible. The current place is teal; places like My Health match none. */}
      <nav className="pt-cbottom" aria-label={menuLabel} data-companion-bottom-bar>
        {items.filter(item => !item.wideOnly).map(item => {
          const Glyph = glyphs[item.id];
          const Icon = item.icon;
          return <button key={item.id} type="button" data-bottom-item={item.id} aria-current={current === item.id ? "page" : undefined} onClick={() => onSelect(item.id)}>
            {Glyph ? <Glyph /> : <Icon aria-hidden="true" />}{item.label}
          </button>;
        })}
      </nav>
    </div>
  );
}
