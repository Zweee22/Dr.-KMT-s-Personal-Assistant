"use client";

import { useState } from "react";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { LayoutDashboard, LogOut, Settings, User } from "lucide-react";
import ChangePassword from "@/app/dashboard/change-password";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

export default function HomeAccount({ approved, administrator, globalLogout }: {
  approved: boolean;
  administrator: boolean;
  globalLogout: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  async function logOut() {
    setBusy(true);
    setError(false);
    try {
      const result = await createBrowserSupabaseClient().auth.signOut(globalLogout ? undefined : { scope: "local" });
      if (result.error) throw result.error;
      window.location.replace("/");
    } catch {
      setError(true);
      setBusy(false);
    }
  }

  return <VStack gap={1}>
    <DropdownMenu button={{ label: "Account", variant: "ghost", icon: <Icon icon={User} />, isDisabled: busy }}
      placement="below" alignment="end"
      items={[
        approved ? { label: "Account settings", icon: Settings, onClick: () => setSettingsOpen(true) }
          : { label: "Caregiver access", icon: User, href: "/dashboard" },
        ...(approved && administrator ? [{ label: "Administration", icon: LayoutDashboard, href: "/admin" }] : []),
        { label: "Log out", icon: LogOut, onClick: () => void logOut() },
      ]} />
    {error && <Text role="alert">Unable to log out. Please try again.</Text>}
    {approved && <Dialog isOpen={settingsOpen} onOpenChange={setSettingsOpen} width={480} purpose="form">
      <DialogHeader title="Account settings" subtitle="Change your caregiver password" onOpenChange={setSettingsOpen} />
      <ChangePassword />
    </Dialog>}
  </VStack>;
}
