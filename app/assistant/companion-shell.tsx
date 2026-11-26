"use client";

// The parent (companion) frame after login. Two views (docs/Companion_Layout.md, owner decisions 2026-11-25/26):
// Look copied from the owner's Google Stitch design (2026-11-26), teal instead of blue.
//   >= 1024px (laptop, big screen): NO sidebar. A white top bar (logo and app name; the parent's name and Log out);
//                              every screen but Home has a "← Back to Home" (or "← Back to <parent>") button above it.
//   <  1024px (tablet, phone): a slim top bar (app badge and name with Log out, or a back arrow and the screen title on
//                              inner screens) and a bottom bar with the main places (Home, Ask, Explore, Messages).
// The two views are switched by CSS (Tailwind `lg:`, 1024px), not by a script hook: the server cannot know the width,
// so a hook would paint the phone view first on every laptop load. Both views are in the markup; one is display:none.
import { ArrowLeft, User, type LucideIcon } from "lucide-react";
import CompanionLogo from "@/app/companion-logo";
import { AppShell } from "@astryxdesign/core/AppShell";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Layout, LayoutContent, LayoutHeader } from "@astryxdesign/core/Layout";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Grid } from "@astryxdesign/core/Grid";
import { Text } from "@astryxdesign/core/Text";
import { TopNav } from "@astryxdesign/core/TopNav";
import { VStack } from "@astryxdesign/core/VStack";
import { useCompanionBackValue, type CompanionBackAction } from "./companion-back";

export type CompanionNavItem = { id: string; label: string; icon: LucideIcon };

export default function CompanionShell({ appName, personName, menuLabel, items, current, onSelect, title: screenTitle, hasWideHeader = false, back: backProp, homeBack, logoutButton, logoutButtonSmall, children }: {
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
  /** Log out (each owns its confirmation dialog): a black pill in the laptop top bar, a small grey pill in the phone top bar. */
  logoutButton: React.ReactNode;
  logoutButtonSmall: React.ReactNode;
  children: React.ReactNode;
}) {
  const registeredBack = useCompanionBackValue();
  const back = backProp ?? registeredBack;
  const title = registeredBack?.title ?? screenTitle;
  const backButton = back && <Button variant="ghost" size="lg" isIconOnly icon={<Icon icon={ArrowLeft} color="inherit" />} label={back.label} onClick={back.onClick} data-companion-back />;
  // Laptop page header: for an inner screen with a back arrow (not for "mobileOnly" detail views, which sit beside their list).
  const hasWideBack = Boolean(back && !back.mobileOnly);
  const wideBack = hasWideBack && back ? { label: back.label, onClick: back.onClick } : current !== "home" ? homeBack : undefined;
  // Laptops: the page title is the page's main heading when shown; otherwise the app name is (main screens other than Home).
  const showWideTitle = hasWideBack || hasWideHeader;
  const avatar = (dark: boolean) => (
    <HStack hAlign="center" vAlign="center" className={`size-7 shrink-0 rounded-full ${dark ? "bg-(--color-accent) text-(--color-on-accent)" : "border border-(--color-accent) bg-(--color-accent-muted) text-(--color-text-accent)"}`} aria-hidden="true">
      <Icon icon={User} size="sm" color="inherit" />
    </HStack>
  );

  // Laptops (Stitch design, with our own logo): logo and app name on the left; the parent's name and Log out on the right.
  const wideBar = (
    <VStack className="hidden lg:flex">
      <TopNav label={appName}
        heading={<HStack gap={3} vAlign="center">
          <CompanionLogo className="size-10 text-(--color-accent)" />
          <Heading level={3} accessibilityLevel={current === "home" || showWideTitle ? 2 : 1} className="text-xl font-semibold tracking-tight">{appName}</Heading>
        </HStack>}
        endContent={<HStack gap={3} vAlign="center">
          <HStack gap={2} vAlign="center" className="rounded-full border border-(--color-border) bg-(--color-background-surface) py-1 ps-1 pe-4">{avatar(true)}<Text weight="medium" className="text-sm">{personName}</Text></HStack>
          {logoutButton}
        </HStack>} />
    </VStack>
  );
  // Tablets and phones: app badge and name with Log out; inner screens show a back arrow and the screen title instead.
  const appBar = (
    <VStack className="bg-(--color-background-body) lg:hidden">
      <TopNav label={appName}
        heading={<HStack gap={2} vAlign="center">
          {backButton || <CompanionLogo className="size-9 text-(--color-accent)" />}
          <Heading level={3} accessibilityLevel={back || current !== "home" ? 1 : 2} className="text-lg font-semibold tracking-tight">{back ? title : appName}</Heading>
        </HStack>}
        endContent={<HStack gap={2} vAlign="center">{logoutButtonSmall}{avatar(false)}</HStack>} />
    </VStack>
  );
  // Tablets and phones: the bottom bar, always visible. The selected place is teal; places like My Health match none.
  const bottomBar = (
    <VStack className="fixed inset-x-0 bottom-0 z-20 border-t border-(--color-border) bg-(--color-background-body) pt-1 pb-2 lg:hidden" data-companion-bottom-bar>
      <Grid columns={items.length} gap={0} role="navigation" aria-label={menuLabel}>
        {items.map(item => {
          const isCurrent = current === item.id;
          return (
            <ClickableCard key={item.id} label={item.label} variant="transparent" padding={2} className="border-0" onClick={() => onSelect(item.id)} aria-current={isCurrent ? "page" : undefined} data-bottom-item={item.id}>
              <VStack gap={1} hAlign="center">
                <Icon icon={item.icon} size="md" color={isCurrent ? "accent" : "secondary"} />
                <Text weight={isCurrent ? "semibold" : "medium"} color={isCurrent ? "accent" : "secondary"} className="text-xs">{item.label}</Text>
              </VStack>
            </ClickableCard>
          );
        })}
      </Grid>
    </VStack>
  );
  // The laptop page header: a big labelled back button (and, for inner screens, the title). Home has its own greeting.

  return (
    <AppShell topNav={<>{appBar}{wideBar}</>} contentPadding={0}>
      {/* No Layout contentWidth: the scrolling area must span the whole window (scrollbar at the window edge, owner
          2026-11-26); the 1024px column is set on the content inside it (assistant-client: `*:max-w-5xl`). */}
      <Layout
        header={wideBack || hasWideHeader ? <LayoutHeader padding={0} className="px-4"><HStack className="mx-auto hidden w-full max-w-5xl lg:flex" paddingBlockStart={6} gap={5} vAlign="center" wrap="wrap">
          {wideBack && <Button size="lg" icon={<Icon icon={ArrowLeft} color="inherit" />} label={wideBack.label} onClick={wideBack.onClick} data-companion-back />}
          {showWideTitle && <Heading level={1} className="text-3xl tracking-tight">{title}</Heading>}
        </HStack></LayoutHeader> : undefined}
        content={<LayoutContent isScrollable={false} padding={0} className="max-lg:pb-24">{children}{bottomBar}</LayoutContent>}
      />
    </AppShell>
  );
}
