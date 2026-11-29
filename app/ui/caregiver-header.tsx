"use client";

import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { TopNav, TopNavHeading } from "@astryxdesign/core/TopNav";
import CompanionLogo from "@/app/companion-logo";
import HomeAccount from "@/app/home-account";

const destinations = [
  { key: "explore", href: "/", label: "Explore" },
  { key: "courses", href: "/courses", label: "My courses" },
  { key: "people", href: "/dashboard", label: "My people" },
] as const;

export default function CaregiverHeader({ active, signedIn = true, approved = true, administrator = false }: {
  active: typeof destinations[number]["key"];
  signedIn?: boolean;
  approved?: boolean;
  administrator?: boolean;
}) {
  return <TopNav
    label={approved ? "Caregiver navigation" : "Main navigation"}
    heading={<TopNavHeading heading="Care Companion" logo={<Icon icon={CompanionLogo} size="lg" />} />}
    centerContent={approved && <HStack gap={2} wrap="wrap">
      {destinations.map(item => <Button key={item.key} href={item.href} label={item.label}
        variant={active === item.key ? "primary" : "ghost"} aria-current={active === item.key ? "page" : undefined} />)}
    </HStack>}
    endContent={signedIn ? <HomeAccount approved={approved} administrator={administrator} globalLogout={active === "people"} />
      : <HStack gap={2} wrap="wrap">
        <Button href="/login" label="Log in" />
        <Button href="/login?mode=signup" label="Register" />
      </HStack>}
  />;
}
