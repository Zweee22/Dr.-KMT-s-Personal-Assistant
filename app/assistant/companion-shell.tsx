"use client";

// The parent (companion) frame after login. Two views (docs/Companion_Layout.md, owner decision 2026-11-25):
//   >= 1024px (laptop):        AppShell + permanent SideNav | full-width content; Ask is the sidebar's primary button.
//   <  1024px (tablet, phone): AppShell mobileNav breakpoint "lg": TopNav app bar (menu button, or a back arrow on
//                              inner screens) + MobileNav drawer built from the same SideNav + a floating Ask button.
// 1024px is also where the care-large theme switches to its touch-screen text sizes.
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
import { useMediaQuery } from "@astryxdesign/core/hooks";

export type CompanionNavItem = { id: string; label: string; icon: LucideIcon };

export const WIDE_QUERY = "(min-width: 1024px)";

export default function CompanionShell({ appName, personName, menuLabel, items, current, onSelect, title, hasWideHeader = false, back, askLabel, onAsk, showAsk, logout, contentWidth, children }: {
  appName: string; personName: string; menuLabel: string;
  items: CompanionNavItem[]; current: string; onSelect: (id: string) => void;
  /** Screen title: always in the app bar on tablets and phones; on laptops in a page header when `hasWideHeader` or `back` is set. */
  title: string;
  hasWideHeader?: boolean;
  /** Inner screens: a back arrow replaces the menu button. */
  back?: { label: string; onClick: () => void };
  askLabel: string; onAsk: () => void; showAsk: boolean;
  /** A SideNavItem-shaped log-out control (it owns its confirmation dialog). */
  logout: React.ReactNode;
  contentWidth: number;
  children: React.ReactNode;
}) {
  const isWide = useMediaQuery(WIDE_QUERY, false);
  const backButton = back && <Button variant="ghost" size="lg" isIconOnly icon={<Icon icon={ArrowLeft} color="inherit" />} label={back.label} onClick={back.onClick} data-companion-back />;
  const askIcon = <Icon icon={MessageCircle} color="inherit" />;
  const ask = <Button variant="primary" size="lg" width="100%" icon={askIcon} label={askLabel} onClick={onAsk} data-companion-ask />;
  // Tablets and phones: a raised button floating above the content, bottom right (owner, 2026-11-25).
  const floatingAsk = <Button variant="primary" size="lg" elevation="med" icon={askIcon} label={askLabel} onClick={onAsk} className="fixed end-4 bottom-8 z-20" data-companion-ask />;

  const sideNav = (
    <SideNav header={<SideNavHeading heading={appName} subheading={personName} />} topContent={isWide && showAsk ? ask : undefined} footer={logout}>
      <SideNavSection title={menuLabel}>
        {items.map(item => <SideNavItem key={item.id} size="lg" label={item.label} icon={item.icon} isSelected={current === item.id} onClick={() => onSelect(item.id)} />)}
      </SideNavSection>
    </SideNav>
  );
  const appBar = isWide ? undefined : (
    <TopNav label={appName} heading={
      <HStack gap={2} vAlign="center">
        {backButton || <MobileNavToggle label={menuLabel} />}
        <Heading level={3} accessibilityLevel={1}>{title}</Heading>
      </HStack>
    } />
  );

  return (
    <AppShell sideNav={sideNav} topNav={appBar} mobileNav={{ breakpoint: "lg", hasToggle: false }} contentPadding={0}>
      <Layout
        contentWidth={contentWidth}
        header={isWide && (back || hasWideHeader) ? <LayoutHeader padding={6} paddingBlockEnd={0}><HStack gap={3} vAlign="center">{backButton}<Heading level={1}>{title}</Heading></HStack></LayoutHeader> : undefined}
        content={<LayoutContent isScrollable={false}>{children}{!isWide && showAsk && floatingAsk}</LayoutContent>}
      />
    </AppShell>
  );
}
