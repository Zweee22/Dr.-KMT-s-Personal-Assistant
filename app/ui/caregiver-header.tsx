import Link from "next/link";
import HomeAccount from "@/app/home-account";
import { Brand } from "@/app/ui/portal/kit";

const destinations = [
  { key: "explore", href: "/", label: "Explore" },
  { key: "courses", href: "/courses", label: "My courses" },
  { key: "people", href: "/dashboard", label: "My people" },
] as const;

/** Portal header: logo, one pill group for the three caregiver areas, account menu. On phones the pills take a full row. */
export default function CaregiverHeader({ active, signedIn = true, approved = true, administrator = false }: {
  active: typeof destinations[number]["key"];
  signedIn?: boolean;
  approved?: boolean;
  administrator?: boolean;
}) {
  return <header className="pt-header">
    <Brand />
    {approved ? <nav className="pt-nav" aria-label="Caregiver navigation">
      {destinations.map(item => <Link key={item.key} href={item.href}
        aria-current={active === item.key ? "page" : undefined}>{item.label}</Link>)}
    </nav> : null}
    <div className="pt-header-end">
      {signedIn ? <HomeAccount approved={approved} administrator={administrator} globalLogout={active === "people"} />
        : <>
          <Link href="/login" className="pt-btn is-ghost">Log in</Link>
          <Link href="/login?mode=signup" className="pt-btn is-primary">Register</Link>
        </>}
    </div>
  </header>;
}
