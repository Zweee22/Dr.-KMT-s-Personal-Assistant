"use client";

import { useRef, useState } from "react";
import { LogOut, MoreHorizontal, Pill, User } from "lucide-react";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { DropdownMenu, DropdownMenuGroup, DropdownMenuItem } from "@astryxdesign/core/DropdownMenu";
import { Icon } from "@astryxdesign/core/Icon";
import { SideNavItem } from "@astryxdesign/core/SideNav";
import { clearActiveGuide } from "@/lib/explore-session";

export default function CompanionLogout({ showMedications = false, optionsLabel, medicationsLabel = "Medications", iconOnly = false, asNavItem = false, asButton = false, asAccount = false, accountName = "", look = "dark", language }: { /** The account menu (companion top bar): the person's name or icon opens "Signed in as…", Medications and Log out. */ asAccount?: boolean; accountName?: string; iconOnly?: boolean; /** asButton: "dark" teal pill (laptop top bar), "light" small grey pill (phone top bar), as on the Stitch design. */ look?: "dark" | "light"; /** A drawer row (companion shell, tablets and phones). */ asNavItem?: boolean; /** A big labelled button (companion shell top bar, laptops). */ asButton?: boolean; language?: string | null; showMedications?: boolean; optionsLabel?: string; medicationsLabel?: string } = {}) {
  const my = /^(my|burmese|myanmar|မြန်မာ)/i.test(language || "");
  const copy = my ? { out: "ထွက်မယ်", signedIn: "Signed in as", title: "Care Companion မှ ထွက်မလား။", detail: "ပြန်ချိတ်ဆက်ရန် သင့် PIN လိုအပ်ပါမည်။", cancel: "မထွက်တော့ပါ", error: "မထွက်နိုင်ပါ။ ပြန်ကြိုးစားပါ။" } : { out: "Log out", signedIn: "Signed in as", title: "Log out of Care Companion?", detail: "You'll need your PIN to connect this or another device again.", cancel: "Cancel", error: "Could not log out. Please try again." };
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);

  async function logout() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/companion/logout", { method: "POST", cache: "no-store", credentials: "same-origin" });
      if (!response.ok || !response.headers.get("content-type")?.includes("application/json")
          || (await response.json()).ok !== true) throw new Error("Logout unavailable.");
      clearActiveGuide();
      const path = window.location.pathname;
      window.location.replace(/^\/companion\/[A-Za-z0-9_-]{43}$/.test(path) ? path : "/");
      return;
    } catch { setError("Could not log out. Please try again."); }
    pending.current = false;
    setBusy(false);
  }

  const ask = () => { setError(""); setConfirming(true); };

  return (
    <>
      {asAccount
        ? <DropdownMenu
            button={{ label: accountName || "Account", variant: "secondary", size: look === "light" ? "sm" : "md", icon: <Icon icon={User} color="accent" />, isIconOnly: look === "light", className: "border border-(--color-accent) text-sm" }}
            hasChevron={false}
            alignment="end">
            <DropdownMenuGroup title={`${copy.signedIn} ${accountName}`}>
              {showMedications && <DropdownMenuItem label={medicationsLabel} icon={Pill} href="/companion/medications" />}
              <DropdownMenuItem label={copy.out} icon={LogOut} onClick={ask} />
            </DropdownMenuGroup>
          </DropdownMenu>
        : asButton
        ? look === "dark"
          ? <Button variant="primary" label={copy.out} onClick={ask} className="px-5 text-sm" data-logout-button />
          : <Button size="sm" variant="secondary" icon={<Icon icon={LogOut} color="accent" />} label={copy.out} onClick={ask} className="border border-(--color-accent) text-sm text-(--color-text-accent)" data-logout-button />
        : asNavItem
        ? <SideNavItem size="lg" label={copy.out} icon={LogOut} onClick={ask} />
        : iconOnly
        ? <Button variant="ghost" isIconOnly icon={<Icon icon={LogOut} />} label={copy.out} onClick={ask} />
        : <DropdownMenu
            button={{ label: optionsLabel || "Care Companion options", variant: "ghost", icon: <Icon icon={MoreHorizontal} />, isIconOnly: !optionsLabel }}
            hasChevron={false}
            alignment="end"
            items={[
              ...(showMedications ? [{ label: medicationsLabel, href: "/companion/medications" }] : []),
              { label: "Log out", icon: LogOut, onClick: ask },
            ]}
          />}
      <AlertDialog
        isOpen={confirming}
        onOpenChange={open => { if (!busy) { setConfirming(open); if (!open) setError(""); } }}
        title={copy.title}
        description={error ? `${copy.detail} ${my ? copy.error : error}` : copy.detail}
        actionLabel={copy.out}
        cancelLabel={copy.cancel}
        actionVariant="primary"
        isActionLoading={busy}
        onAction={() => void logout()}
      />
    </>
  );
}
