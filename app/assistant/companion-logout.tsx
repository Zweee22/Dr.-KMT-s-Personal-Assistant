"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

export default function CompanionLogout({ showMedications = false, optionsLabel, medicationsLabel = "Medications" }: { showMedications?: boolean; optionsLabel?: string; medicationsLabel?: string } = {}) {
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
      const path = window.location.pathname;
      window.location.replace(/^\/companion\/[A-Za-z0-9_-]{43}$/.test(path) ? path : "/");
      return;
    } catch { setError("Could not log out. Please try again."); }
    pending.current = false;
    setBusy(false);
  }

  return (
    <>
      <details ref={menu} className="relative" onKeyDown={event => {
        if (event.key === "Escape" && menu.current) {
          menu.current.open = false;
          opener.current?.focus();
        }
      }} onBlur={event => {
        // Keyboard focus leaving the menu dismisses it. A null target can be
        // an internal Safari tap; outside taps are handled by pointerdown.
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node) && menu.current) menu.current.open = false;
      }}>
        <summary ref={opener} aria-label={optionsLabel || "Care Companion options"} className="flex min-h-12 min-w-12 cursor-pointer list-none items-center justify-center rounded-lg text-3xl text-gray-600 focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
          {!optionsLabel && <span aria-hidden="true">⋯</span>}{optionsLabel && <span className="learning-options-label">{optionsLabel}</span>}
        </summary>
        <div className="absolute right-0 top-full mt-1 min-w-40 rounded-xl border bg-white p-2 text-gray-900 shadow-lg">
          {showMedications && <Link href="/companion/medications" className="flex min-h-12 items-center rounded-lg px-4 py-3 text-base">{medicationsLabel}</Link>}
          <button type="button" className="min-h-12 w-full rounded-lg px-4 py-3 text-left text-base focus-visible:outline-2" onClick={() => {
            if (menu.current) menu.current.open = false;
            setError("");
            dialog.current?.showModal();
          }}>Log out</button>
        </div>
      </details>
      <dialog ref={dialog} aria-labelledby="logout-title" aria-describedby="logout-detail" className="m-auto max-w-sm rounded-2xl bg-white p-6 text-gray-900 backdrop:bg-black/40" onCancel={event => { if (busy) event.preventDefault(); }}>
        <h2 id="logout-title" className="text-xl font-semibold">Log out of Care Companion?</h2>
        <p id="logout-detail" className="mt-3">You&apos;ll need your PIN to connect this or another device again.</p>
        {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" disabled={busy} className="rounded-lg border px-4 py-2" onClick={cancel}>Cancel</button>
          <button type="button" disabled={busy} className="rounded-lg bg-black px-4 py-2 text-white disabled:opacity-60" onClick={() => void logout()}>{busy ? "Logging out…" : "Log out"}</button>
        </div>
      </dialog>
    </>
  );
}
