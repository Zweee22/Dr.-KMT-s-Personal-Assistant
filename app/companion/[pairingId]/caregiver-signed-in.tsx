"use client";

import { useState } from "react";
import Link from "next/link";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import Icon from "@/app/ui/icons";

/**
 * Shown instead of the PIN form when this browser is signed in as a caregiver: a parent PIN
 * can never connect over a caregiver login, so explain where to open the link instead.
 */
export default function CaregiverSignedIn() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function logOut() {
    setBusy(true);
    setError("");
    try {
      const result = await createBrowserSupabaseClient().auth.signOut({ scope: "local" });
      if (result.error) throw new Error();
      // Reload the same pairing link: without the caregiver login it shows the PIN form.
      window.location.reload();
    } catch {
      setError("Could not log out. Please try again.");
      setBusy(false);
    }
  }

  return (
    <>
      <span className="cc-entry-mark" aria-hidden="true"><Icon name="user" /></span>
      <h1 id="companion-heading" className="cc-entry-title">You’re signed in as a caregiver</h1>
      <p className="mt-4 text-center text-lg leading-relaxed text-muted">
        This link is for your family member’s phone or tablet. A PIN cannot connect while a caregiver account is signed in on this browser.
      </p>
      <ul className="mt-5 grid gap-3 text-lg leading-relaxed">
        <li className="cc-panel flex gap-3"><Icon name="phone" size={22} className="mt-1 shrink-0 text-primary" />Open the link on your family member’s device, then enter the PIN there.</li>
        <li className="cc-panel flex gap-3"><Icon name="eyeOff" size={22} className="mt-1 shrink-0 text-primary" />To try it on this device, open the link in a private window.</li>
      </ul>
      {error && <p role="alert" className="cc-alert cc-alert-danger mt-4 text-lg">{error}</p>}
      <div className="mt-6 flex flex-col gap-3">
        <button type="button" disabled={busy} onClick={() => void logOut()} className="cc-btn cc-btn-primary cc-btn-block min-h-14 text-lg">
          <Icon name="logOut" size={22} />{busy ? "Logging out…" : "Log out of caregiver account"}
        </button>
        <Link href="/dashboard" className="cc-btn cc-btn-block min-h-14 text-lg">Go to caregiver dashboard</Link>
      </div>
    </>
  );
}
