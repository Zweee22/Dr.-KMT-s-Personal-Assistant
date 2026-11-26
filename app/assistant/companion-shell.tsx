"use client";

// The parent (companion) frame after login. Two views (docs/Companion_Layout.md, owner decisions 2026-11-25):
//   >= 1024px (laptop, big screen): NO sidebar. A wide top bar with big labelled buttons (Home, Ask a Question, Log out);
//                              every screen but Home has a big "← Back to Home" (or "← Back to <parent>") button above it.
//   <  1024px (tablet, phone): TopNav app bar (menu button, or a back arrow on inner screens) + a MobileNav drawer +
//                              a floating Ask button.
// 1024px is also where the care-large theme switches to its laptop sizes (22px text, 60px+ controls).
// The two views are switched by CSS (Tailwind `lg:`, 1024px), not by a script hook: the server cannot know the width,
// so a hook would paint the phone view first on every laptop load. Both views are in the markup; one is display:none.
import { ArrowLeft, House, MessageCircle, type LucideIcon } from "lucide-react";
import { AppShell, useAppShellMobile } from "@astryxdesign/core/AppShell";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Layout, LayoutContent, LayoutHeader } from "@astryxdesign/core/Layout";
import { MobileNav, MobileNavToggle } from "@astryxdesign/core/MobileNav";
import { SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { Text } from "@astryxdesign/core/Text";
import { TopNav } from "@astryxdesign/core/TopNav";
import { VStack } from "@astryxdesign/core/VStack";
import { useCompanionBackValue, type CompanionBackAction } from "./companion-back";

export type CompanionNavItem = { id: string; label: string; icon: LucideIcon };

export default function CompanionShell({ appName, personName, menuLabel, items, current, onSelect, title: screenTitle, hasWideHeader = false, back: backProp, homeBack, askLabel, onAsk, showAsk, showAskWide = showAsk, logout, logoutButton, contentWidth, children }: {
  appName: string; personName: string; menuLabel: string;
  items: CompanionNavItem[]; current: string; onSelect: (id: string) => void;
  /** Screen title: always in the app bar on tablets and phones; on laptops in a page header when `hasWideHeader` or `back` is set. */
  title: string;
  hasWideHeader?: boolean;
  /** Inner screens: a back arrow replaces the menu button. A screen can also register one with <CompanionBack/>. */
  back?: NonNullable<CompanionBackAction>;
  /** Laptop only: the big "← Back to Home" button shown on every screen but Home when the screen has no back arrow of its own. */
  homeBack?: { label: string; onClick: () => void };
  askLabel: string; onAsk: () => void;
  /** The floating Ask button (tablets and phones). */
  showAsk: boolean;
  /** The top-bar Ask button (laptops); defaults to `showAsk`. */
  showAskWide?: boolean;
  /** Log out as a drawer row (tablets and phones) and as a big top-bar button (laptops); each owns its confirmation dialog. */
  logout: React.ReactNode;
  logoutButton: React.ReactNode;
  contentWidth: number;
  children: React.ReactNode;
}) {
  const registeredBack = useCompanionBackValue();
  const back = backProp ?? registeredBack;
  const title = registeredBack?.title ?? screenTitle;
  const backButton = (extraClass?: string) => back && <Button variant="ghost" size="lg" isIconOnly icon={<Icon icon={ArrowLeft} color="inherit" />} label={back.label} onClick={back.onClick} className={extraClass} data-companion-back />;
  // Laptop page header: for Home, or an inner screen with a back arrow (not for "mobileOnly" detail views, which sit beside their list).
  const hasWideBack = Boolean(back && !back.mobileOnly);
  const askIcon = <Icon icon={MessageCircle} color="inherit" />;
  // Tablets and phones: a raised button floating above the content, bottom right (owner, 2026-11-25).
  const floatingAsk = <Button variant="primary" size="lg" elevation="med" icon={askIcon} label={askLabel} onClick={onAsk} className="fixed end-4 bottom-10 z-20 lg:hidden" data-companion-ask />;

  const homeItem = items.find(item => item.id === "home");
  // Laptops: the whole menu is three big labelled buttons that never move.
  const wideBar = (
    <VStack className="hidden lg:flex">
      <TopNav label={appName}
        heading={<HStack gap={4} vAlign="center"><Heading level={3} accessibilityLevel={2}>{appName}</Heading><Text color="secondary">{personName}</Text></HStack>}
        endContent={<HStack gap={4} vAlign="center">
          {homeItem && <Button size="lg" variant="secondary" icon={<Icon icon={House} color="inherit" />} label={homeItem.label} onClick={() => onSelect("home")} data-companion-home />}
          {showAskWide && <Button variant="primary" size="lg" icon={askIcon} label={askLabel} onClick={onAsk} data-companion-ask />}
          {logoutButton}
        </HStack>} />
    </VStack>
  );
  // Tablets and phones: an app bar with the menu button (or a back arrow on inner screens).
  const appBar = (
    <VStack className="lg:hidden">
      <TopNav label={appName} heading={
        <HStack gap={2} vAlign="center">
          {backButton() || <MobileNavToggle label={menuLabel} />}
          <Heading level={3} accessibilityLevel={1}>{title}</Heading>
        </HStack>
      } />
    </VStack>
  );
  const drawer = (
    <MobileNav header={appName}>
      <SideNavSection title={menuLabel}>
        {items.map(item => <DrawerItem key={item.id} item={item} isSelected={current === item.id} onSelect={onSelect} />)}
      </SideNavSection>
      {logout}
    </MobileNav>
  );
  // The laptop page header: a big labelled back button (and, for inner screens, the title). Home has the greeting only.
  const wideBack = hasWideBack && back ? { label: back.label, onClick: back.onClick } : current !== "home" ? homeBack : undefined;
  const showWideTitle = hasWideBack || hasWideHeader;

  return (
    <AppShell topNav={<>{appBar}{wideBar}</>} mobileNav={{ breakpoint: "lg", hasToggle: false, content: drawer }} contentPadding={0}>
      <Layout
        contentWidth={contentWidth}
        header={wideBack || hasWideHeader ? <LayoutHeader padding={0}><HStack className="hidden lg:flex" padding={8} paddingBlockEnd={0} gap={5} vAlign="center" wrap="wrap">
          {wideBack && <Button size="lg" icon={<Icon icon={ArrowLeft} color="inherit" />} label={wideBack.label} onClick={wideBack.onClick} data-companion-back />}
          {showWideTitle && <Heading level={1}>{title}</Heading>}
        </HStack></LayoutHeader> : undefined}
        content={<LayoutContent isScrollable={false}>{children}{showAsk && floatingAsk}</LayoutContent>}
      />
    </AppShell>
  );
}

/** A drawer row that closes the drawer after choosing (a custom drawer does not close by itself). */
function DrawerItem({ item, isSelected, onSelect }: { item: CompanionNavItem; isSelected: boolean; onSelect: (id: string) => void }) {
  const { closeMobileNav } = useAppShellMobile();
  return <SideNavItem size="lg" label={item.label} icon={item.icon} isSelected={isSelected} onClick={() => { closeMobileNav(); onSelect(item.id); }} />;
}
