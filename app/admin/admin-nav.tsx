"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Overview", icon: "◧", exact: true },
  { href: "/admin/explore", label: "Explore Lessons", icon: "✎", exact: false },
  { href: "/admin/users", label: "User Management", icon: "☺", exact: false },
  { href: "/admin/settings", label: "Settings", icon: "⚙", exact: false },
] as const;

export default function AdminNav({ email }: { email: string }) {
  const pathname = usePathname() ?? "";
  return (
    <aside className="admin-sidebar" aria-label="Administration">
      <div className="admin-brand">
        <strong>Care Companion</strong>
        <span>Administration</span>
      </div>
      <nav className="admin-nav">
        {LINKS.map(link => {
          const active = link.exact ? pathname === link.href : pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <Link key={link.href} href={link.href} aria-current={active ? "page" : undefined}>
              <span className="admin-nav-icon" aria-hidden="true">{link.icon}</span>
              {link.label}
            </Link>
          );
        })}
      </nav>
      <div className="admin-sidebar-footer">
        {email && <span>Signed in as {email}</span>}
        <Link href="/dashboard">← Caregiver dashboard</Link>
      </div>
    </aside>
  );
}
