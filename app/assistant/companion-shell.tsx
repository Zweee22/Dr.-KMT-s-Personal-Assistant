"use client";

// The parent (companion) frame after login. Two views (docs/Companion_Layout.md, owner decision 2026-11-25):
//   >= 1024px (laptop):        AppShell + permanent SideNav | full-width content; Ask is the sidebar's primary button.
//   <  1024px (tablet, phone): AppShell mobileNav breakpoint "lg": TopNav app bar (menu button, or a back arrow on
//                              inner screens) + MobileNav drawer built from the same SideNav + a floating Ask button.
// 1024px is also where the care-large theme switches to its touch-screen text sizes.
// The two views are switched by CSS (Tailwind `lg:`, 1024px), not by a script hook: the server cannot know the width,
// so a hook would paint the phone view first on every laptop load. Both views are in the markup; one is display:none.
import { ArrowLeft, MessageCircle, type LucideIcon } from "lucide-react";
import { AppShell } from "@astryxdesign/core/AppShell";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Layout, LayoutContent, LayoutHeader } from "@astryxdesign/core/Layout";
import { MobileNavToggle } from "@astryxdesign/core/MobileNav";
import { SideNav, SideNavHeading, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { TopNav } from "@astryxdesign/core/TopNav";
import { VStack } from "@astryxdesign/core/VStack";
import { useCompanionBackValue, type CompanionBackAction } from "./companion-back";

export type CompanionNavItem = { id: string; label: string; icon: LucideIcon };

export default function CompanionShell({ appName, personName, menuLabel, items, current, onSelect, title: screenTitle, hasWideHeader = false, back: backProp, askLabel, onAsk, showAsk, logout, contentWidth, children }: {
  appName: string; personName: string; menuLabel: string;
  items: CompanionNavItem[]; current: string; onSelect: (id: string) => void;
  /** Screen title: always in the app bar on tablets and phones; on laptops in a page header when `hasWideHeader` or `back` is set. */
  title: string;
  hasWideHeader?: boolean;
  /** Inner screens: a back arrow replaces the menu button. A screen can also register one with <CompanionBack/>. */
  back?: NonNullable<CompanionBackAction>;
  askLabel: string; onAsk: () => void; showAsk: boolean;
  /** A SideNavItem-shaped log-out control (it owns its confirmation dialog). */
  logout: React.ReactNode;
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
  // Laptop only: the sidebar's own Ask button (hidden in the drawer, where the floating button is).
  const ask = <Button variant="primary" size="lg" width="100%" icon={askIcon} label={askLabel} onClick={onAsk} className="hidden lg:inline-flex" data-companion-ask />;
  // Tablets and phones: a raised button floating above the content, bottom right (owner, 2026-11-25).
  const floatingAsk = <Button variant="primary" size="lg" elevation="med" icon={askIcon} label={askLabel} onClick={onAsk} className="fixed end-4 bottom-10 z-20 lg:hidden" data-companion-ask />;

  const sideNav = (
    <SideNav header={<SideNavHeading heading={appName} subheading={personName} />} topContent={showAsk ? ask : undefined} footer={logout}>
      <SideNavSection title={menuLabel}>
        {items.map(item => <SideNavItem key={item.id} size="lg" label={item.label} icon={item.icon} isSelected={current === item.id} onClick={() => onSelect(item.id)} />)}
      </SideNavSection>
    </SideNav>
  );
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

  return (
    <AppShell sideNav={sideNav} topNav={appBar} mobileNav={{ breakpoint: "lg", hasToggle: false }} contentPadding={0}>
      <Layout
        contentWidth={contentWidth}
        header={hasWideBack || hasWideHeader ? <LayoutHeader padding={0}><HStack className="hidden lg:flex" padding={6} paddingBlockEnd={0} gap={3} vAlign="center">{hasWideBack && backButton()}<Heading level={1}>{title}</Heading></HStack></LayoutHeader> : undefined}
        content={<LayoutContent isScrollable={false}>{children}{showAsk && floatingAsk}</LayoutContent>}
      />
    </AppShell>
  );
}
