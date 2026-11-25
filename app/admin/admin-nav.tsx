"use client";

import { usePathname } from "next/navigation";
import { ArrowLeft, BookOpen, LayoutDashboard, SlidersHorizontal, Users } from "lucide-react";
import { Icon } from "@astryxdesign/core/Icon";
import { SideNav, SideNavHeading, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { Text } from "@astryxdesign/core/Text";
import CompanionLogo from "@/app/companion-logo";

const LINKS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/explore", label: "Explore Lessons", icon: BookOpen, exact: false },
  { href: "/admin/users", label: "User Management", icon: Users, exact: false },
  { href: "/admin/settings", label: "Settings", icon: SlidersHorizontal, exact: false },
] as const;

export default function AdminNav({ email }: { email: string }) {
  const pathname = usePathname() ?? "";
  return (
    <SideNav
      header={<SideNavHeading heading="Care Companion" subheading="Administration" icon={<Icon icon={CompanionLogo} size="lg" />} />}
      footer={
        <SideNavSection title="Account" isHeaderHidden>
          {email && <Text type="supporting" color="secondary">Signed in as {email}</Text>}
          <SideNavItem label="Caregiver dashboard" icon={ArrowLeft} href="/dashboard" />
        </SideNavSection>
      }
    >
      <SideNavSection title="Administration" isHeaderHidden>
        {LINKS.map(link => {
          const active = link.exact ? pathname === link.href : pathname === link.href || pathname.startsWith(`${link.href}/`);
          return <SideNavItem key={link.href} label={link.label} icon={link.icon} href={link.href} isSelected={active} />;
        })}
      </SideNavSection>
    </SideNav>
  );
}
