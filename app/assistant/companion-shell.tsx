"use client";

// The parent (companion) frame after login. Two views (docs/Companion_Layout.md, owner decisions 2026-11-25/26):
//   >= 1024px (laptop, big screen): NO sidebar. A wide top bar with big labelled buttons (Home, Ask a Question, Log out);
//                              every screen but Home has a big "← Back to Home" (or "← Back to <parent>") button above it.
//   <  1024px (tablet, phone): a slim top bar (app name and Log out, or a back arrow and the screen title on inner screens)
//                              and a bottom bar with the main places (Home, Ask, Explore, Messages).
// 1024px is also where the care-large theme switches to its laptop sizes (22px text, 60px+ controls).
// The two views are switched by CSS (Tailwind `lg:`, 1024px), not by a script hook: the server cannot know the width,
// so a hook would paint the phone view first on every laptop load. Both views are in the markup; one is display:none.
import { ArrowLeft, House, Heart, MessageCircle, type LucideIcon } from "lucide-react";
import { AppShell } from "@astryxdesign/core/AppShell";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Layout, LayoutContent, LayoutHeader } from "@astryxdesign/core/Layout";
import { Card } from "@astryxdesign/core/Card";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Grid } from "@astryxdesign/core/Grid";
import { Text } from "@astryxdesign/core/Text";
import { TopNav } from "@astryxdesign/core/TopNav";
import { VStack } from "@astryxdesign/core/VStack";
import { useCompanionBackValue, type CompanionBackAction } from "./companion-back";

export type CompanionNavItem = { id: string; label: string; icon: LucideIcon };

export default function CompanionShell({ appName, personName, menuLabel, items, current, onSelect, title: screenTitle, hasWideHeader = false, back: backProp, homeBack, askLabel, onAsk, showAskWide = true, logoutButton, contentWidth, children }: {
  appName: string; personName: string;
  /** Name of the bottom bar for screen readers (it must differ from the top bar's name). */
  menuLabel: string;
  /** The bottom bar on tablets and phones (a few main places). `current` may match none of them (e.g. My Health). */
  items: CompanionNavItem[]; current: string; onSelect: (id: string) => void;
  /** Screen title: in the top bar on inner screens of tablets and phones; on laptops in a page header when `hasWideHeader` or `back` is set. */
  title: string;
  hasWideHeader?: boolean;
  /** Inner screens: a back arrow replaces the app name. A screen can also register one with <CompanionBack/>. */
  back?: NonNullable<CompanionBackAction>;
  /** Laptop only: the big "← Back to Home" button shown on every screen but Home when the screen has no back arrow of its own. */
  homeBack?: { label: string; onClick: () => void };
  askLabel: string; onAsk: () => void;
  /** The top-bar Ask button (laptops). */
  showAskWide?: boolean;
  /** Log out: a button in the top bar on every screen size; it owns its confirmation dialog. */
  logoutButton: React.ReactNode;
  contentWidth: number;
  children: React.ReactNode;
}) {
  const registeredBack = useCompanionBackValue();
  const back = backProp ?? registeredBack;
  const title = registeredBack?.title ?? screenTitle;
  const backButton = back && <Button variant="ghost" size="lg" isIconOnly icon={<Icon icon={ArrowLeft} color="inherit" />} label={back.label} onClick={back.onClick} data-companion-back />;
  // Laptop page header: for Home, or an inner screen with a back arrow (not for "mobileOnly" detail views, which sit beside their list).
  const hasWideBack = Boolean(back && !back.mobileOnly);
  const askIcon = <Icon icon={MessageCircle} color="inherit" />;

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
  // Tablets and phones: the app name with Log out; inner screens show a back arrow and the screen title instead.
  const appBar = (
    <VStack className="lg:hidden">
      <TopNav label={appName}
        heading={<HStack gap={2} vAlign="center">
          {backButton || <Icon icon={Heart} color="accent" />}
          <Heading level={3} accessibilityLevel={back || current !== "home" ? 1 : 2}>{back ? title : appName}</Heading>
        </HStack>}
        endContent={logoutButton} />
    </VStack>
  );
  // Tablets and phones: the bottom bar, always visible. The selected place is marked; places like My Health match none.
  const bottomBar = (
    <Card padding={1} elevation="med" className="fixed inset-x-0 bottom-0 z-20 lg:hidden" data-companion-bottom-bar>
      <Grid columns={items.length} gap={1} role="navigation" aria-label={menuLabel}>
        {items.map(item => (
          <ClickableCard key={item.id} label={item.label} variant="transparent" padding={2} onClick={() => onSelect(item.id)} aria-current={current === item.id ? "page" : undefined} data-bottom-item={item.id}>
            <VStack gap={1} hAlign="center">
              <Icon icon={item.icon} size="lg" color={current === item.id ? "accent" : "secondary"} />
              <Text type="supporting" weight={current === item.id ? "bold" : "semibold"} color={current === item.id ? "accent" : undefined}>{item.label}</Text>
            </VStack>
          </ClickableCard>
        ))}
      </Grid>
    </Card>
  );
  // The laptop page header: a big labelled back button (and, for inner screens, the title). Home has the greeting only.
  const wideBack = hasWideBack && back ? { label: back.label, onClick: back.onClick } : current !== "home" ? homeBack : undefined;
  const showWideTitle = hasWideBack || hasWideHeader;

  return (
    <AppShell topNav={<>{appBar}{wideBar}</>} contentPadding={0}>
      <Layout
        contentWidth={contentWidth}
        header={wideBack || hasWideHeader ? <LayoutHeader padding={0}><HStack className="hidden lg:flex" padding={8} paddingBlockEnd={0} gap={5} vAlign="center" wrap="wrap">
          {wideBack && <Button size="lg" icon={<Icon icon={ArrowLeft} color="inherit" />} label={wideBack.label} onClick={wideBack.onClick} data-companion-back />}
          {showWideTitle && <Heading level={1}>{title}</Heading>}
        </HStack></LayoutHeader> : undefined}
        content={<LayoutContent isScrollable={false} className="max-lg:pb-24">{children}{bottomBar}</LayoutContent>}
      />
    </AppShell>
  );
}
