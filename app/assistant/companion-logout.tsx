"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ExitGlyph, PillGlyph, UserGlyph } from "@/app/ui/portal/line-art";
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

  // Plain elements with portal classes (learner scale comes from the companion frame). The confirmation is a
  // native dialog rendered only while open; the logout tests read this tree directly.
  const menuItems = <>
    {showMedications && <Link role="menuitem" href="/companion/medications"><PillGlyph />{medicationsLabel}</Link>}
    <hr className="pt-menu-rule" />
    <button type="button" role="menuitem" className="is-quiet-danger" onClick={ask}><ExitGlyph />{copy.out}</button>
  </>;
  return (
    <>
      {asAccount
        ? <details className={`pt-menu pt-account${look === "light" ? " is-icon" : ""}`}>
            <summary aria-label={accountName || "Account"}><span className="pt-avatar"><UserGlyph /></span>{look === "light" ? null : <span className="pt-account-name">{accountName || "Account"}</span>}{look === "light" ? null : <ChevronDown className="pt-account-chevron" />}</summary>
            <div className="pt-menu-list" role="menu">
              <div className="pt-menu-title"><span className="pt-avatar is-large"><UserGlyph /></span><span className="pt-stack is-tight"><span className="pt-meta">{copy.signedIn}</span><span className="pt-tile-title">{accountName}</span></span></div>
              {menuItems}
            </div>
          </details>
        : asButton
        ? <button type="button" className={`pt-btn ${look === "dark" ? "is-primary" : "is-ghost is-compact"}`} onClick={ask} data-logout-button>
            {look === "dark" ? null : <ExitGlyph />}{copy.out}</button>
        : asNavItem || iconOnly
        ? <button type="button" className="pt-btn is-ghost" aria-label={copy.out} onClick={ask}><ExitGlyph />{asNavItem ? copy.out : null}</button>
        : <details className="pt-menu is-icon">
            <summary aria-label={optionsLabel || "Care Companion options"}><span className="pt-avatar"><UserGlyph /></span>{optionsLabel || null}</summary>
            <div className="pt-menu-list" role="menu">{menuItems}</div>
          </details>}
      {confirming && <dialog open className="pt-dialog" aria-modal="true" aria-labelledby="logout-title" data-logout-dialog
        onKeyDown={event => { if (event.key === "Escape" && !busy) { setConfirming(false); setError(""); } }}>
        <div className="pt-dialog-card">
          <h2 className="pt-h2" id="logout-title">{copy.title}</h2>
          <p className="pt-text">{error ? `${copy.detail} ${my ? copy.error : error}` : copy.detail}</p>
          <div className="pt-row">
            <button type="button" className="pt-btn is-ghost" autoFocus disabled={busy} onClick={() => { setConfirming(false); setError(""); }} data-logout-cancel>{copy.cancel}</button>
            <button type="button" className="pt-btn is-primary" disabled={busy} onClick={() => void logout()} data-logout-confirm>{busy ? "…" : copy.out}</button>
          </div>
        </div>
      </dialog>}
    </>
  );
}
