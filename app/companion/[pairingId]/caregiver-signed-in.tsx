"use client";

import { useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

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
      <div className="pt-stack is-tight">
        <h1 className="pt-h2">You’re signed in as a caregiver</h1>
        <p className="pt-text">
          This link is for your family member’s phone or tablet. A PIN cannot connect while a caregiver account is signed in on this browser.
        </p>
      </div>
      <ul className="pt-steps">
        <li>Open the link on your family member’s device, then enter the PIN there.</li>
        <li>To try it on this device, open the link in a private window.</li>
      </ul>
      {error && <p className="pt-notice is-error" role="alert">{error}</p>}
      <div className="pt-stack">
        <button type="button" className="pt-btn is-primary is-block" disabled={busy} onClick={() => void logOut()}>Log out of caregiver account</button>
        <a href="/dashboard" className="pt-btn is-ghost is-block">Go to caregiver dashboard</a>
      </div>
    </>
  );
}
