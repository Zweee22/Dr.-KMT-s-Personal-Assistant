"use client";

import { useEffect, useRef, useState } from "react";
import { clearActiveGuide } from "@/lib/explore-session";
import Link from "next/link";

export default function CompanionLogout({ showMedications = false, optionsLabel, medicationsLabel = "Medications", iconOnly = false, language }: { iconOnly?: boolean; language?: string | null; showMedications?: boolean; optionsLabel?: string; medicationsLabel?: string } = {}) {
  const my = /^(my|burmese|myanmar|မြန်မာ)/i.test(language || "");
  const copy = my ? { out: "ထွက်မယ်", title: "Care Companion မှ ထွက်မလား။", detail: "ပြန်ချိတ်ဆက်ရန် သင့် PIN လိုအပ်ပါမည်။", cancel: "မထွက်တော့ပါ", busy: "ထွက်နေပါသည်…", error: "မထွက်နိုင်ပါ။ ပြန်ကြိုးစားပါ။" } : { out: "Log out", title: "Log out of Care Companion?", detail: "You'll need your PIN to connect this or another device again.", cancel: "Cancel", busy: "Logging out…", error: "Could not log out. Please try again." };
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement>(null);
  const pending = useRef(false);
  const menu = useRef<HTMLDetailsElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function dismissOutside(event: PointerEvent) {
      if (menu.current?.open && !menu.current.contains(event.target as Node)) {
        menu.current.open = false;
      }
    }
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, []);

  function cancel() {
    dialog.current?.close();
    setError("");
    opener.current?.focus();
  }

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

  return (
    <>
      {iconOnly ? <button type="button" ref={element => { opener.current = element; }} aria-label={copy.out} title={copy.out} className="learner-icon-button" onClick={() => { setError(""); dialog.current?.showModal(); }}><svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10 4H4v16h6M13 7l5 5-5 5M8 12h10" /></svg></button> : <details ref={menu} className="relative" onKeyDown={event => {
        if (event.key === "Escape" && menu.current) {
          menu.current.open = false;
          opener.current?.focus();
        }
      }} onBlur={event => {
        // Keyboard focus leaving the menu dismisses it. A null target can be
        // an internal Safari tap; outside taps are handled by pointerdown.
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node) && menu.current) menu.current.open = false;
      }}>
        <summary ref={opener} aria-label={optionsLabel || "Care Companion options"} className="flex min-h-12 min-w-12 cursor-pointer list-none items-center justify-center rounded-lg text-3xl text-muted focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
          {!optionsLabel && <span aria-hidden="true">⋯</span>}{optionsLabel && <span className="learning-options-label">{optionsLabel}</span>}
        </summary>
        <div className="cc-rise absolute right-0 top-full z-40 mt-1 min-w-48 rounded-card border border-line bg-surface p-2 text-ink shadow-raised">
          {showMedications && <Link href="/companion/medications" className="flex min-h-12 items-center rounded-control px-4 py-3 text-lg hover:bg-surface-2">{medicationsLabel}</Link>}
          <button type="button" className="min-h-12 w-full rounded-control px-4 py-3 text-left text-lg hover:bg-surface-2 focus-visible:outline-2" onClick={() => {
            if (menu.current) menu.current.open = false;
            setError("");
            dialog.current?.showModal();
          }}>Log out</button>
        </div>
      </details>}
      <dialog ref={dialog} aria-labelledby="logout-title" aria-describedby="logout-detail" className="m-auto max-w-sm rounded-card bg-surface p-6 text-ink shadow-raised backdrop:bg-black/40" onCancel={event => { event.preventDefault(); if (!busy) cancel(); }}>
        <h2 id="logout-title" className="text-xl font-semibold">{copy.title}</h2>
        <p id="logout-detail" className="mt-3">{copy.detail}</p>
        {error && <p role="alert" className="cc-alert cc-alert-danger mt-3">{my ? copy.error : error}</p>}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button type="button" disabled={busy} className="cc-btn min-h-12 px-5" onClick={cancel}>{copy.cancel}</button>
          <button type="button" disabled={busy} className="cc-btn cc-btn-primary min-h-12 px-5" onClick={() => void logout()}>{busy ? copy.busy : copy.out}</button>
        </div>
      </dialog>
    </>
  );
}
