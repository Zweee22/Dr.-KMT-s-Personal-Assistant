"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import CompanionLogo from "@/app/companion-logo";
import Icon from "@/app/ui/icons";

const LINKS = [
  { href: "/admin", label: "Overview", icon: "dashboard", exact: true },
  { href: "/admin/explore", label: "Explore Lessons", icon: "book", exact: false },
  { href: "/admin/users", label: "User Management", icon: "users", exact: false },
  { href: "/admin/settings", label: "Settings", icon: "sliders", exact: false },
] as const;

export default function AdminNav({ email }: { email: string }) {
  const pathname = usePathname() ?? "";
  return (
    <aside className="admin-sidebar" aria-label="Administration">
      <div className="admin-brand">
        <CompanionLogo className="admin-brand-mark" />
        <div className="admin-brand-text"><strong>Care Companion</strong>
        <span>Administration</span></div>
      </div>
      <nav className="admin-nav">
        {LINKS.map(link => {
          const active = link.exact ? pathname === link.href : pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <Link key={link.href} href={link.href} aria-current={active ? "page" : undefined}>
              <span className="admin-nav-icon" aria-hidden="true"><Icon name={link.icon} size={18} /></span>
              {link.label}
            </Link>
          );
        })}
      </nav>
      <div className="admin-sidebar-footer">
        {email && <span>Signed in as {email}</span>}
        <Link href="/dashboard"><Icon name="arrowLeft" size={18} /> Caregiver dashboard</Link>
      </div>
    </aside>
  );
}
