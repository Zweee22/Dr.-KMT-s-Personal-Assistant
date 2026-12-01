"use client";

import { useState } from "react";
import Link from "next/link";
import ChangePassword from "@/app/dashboard/change-password";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { ExitGlyph, GearGlyph, GridGlyph, UserGlyph } from "@/app/ui/portal/line-art";

/** Account menu on a native <details>: keyboard and screen-reader friendly without extra hooks. */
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

  return <div>
    <details className="pt-menu">
      <summary aria-label="Account menu"><span className="pt-avatar"><UserGlyph /></span>Account</summary>
      <div className="pt-menu-list" role="menu">
        {approved
          ? <button type="button" role="menuitem" onClick={() => setSettingsOpen(true)}><GearGlyph />Account settings</button>
          : <Link role="menuitem" href="/dashboard"><UserGlyph />Caregiver access</Link>}
        {approved && administrator && <Link role="menuitem" href="/admin"><GridGlyph />Administration</Link>}
        <button type="button" role="menuitem" disabled={busy} onClick={() => void logOut()}><ExitGlyph />Log out</button>
      </div>
    </details>
    {error && <p className="pt-error-text" role="alert">Unable to log out. Please try again.</p>}
    {approved && <dialog open={settingsOpen} className="pt-dialog" aria-modal="true" aria-labelledby="pt-settings-title"
      onKeyDown={event => { if (event.key === "Escape") setSettingsOpen(false); }}>
      <div className="pt-dialog-card">
        <div className="pt-between">
          <div><h2 className="pt-h2" id="pt-settings-title">Account settings</h2><p className="pt-meta">Change your caregiver password</p></div>
          <button type="button" className="pt-btn is-ghost" onClick={() => setSettingsOpen(false)}>Close</button>
        </div>
        <ChangePassword />
      </div>
    </dialog>}
  </div>;
}
