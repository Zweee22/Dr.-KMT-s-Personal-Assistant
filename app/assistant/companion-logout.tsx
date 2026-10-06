"use client";

import { useRef, useState } from "react";

export default function CompanionLogout() {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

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
      <button ref={opener} type="button" className="mb-4 self-end rounded-lg border px-4 py-2" onClick={() => { setError(""); dialog.current?.showModal(); }}>Log out</button>
      <dialog ref={dialog} aria-labelledby="logout-title" aria-describedby="logout-detail" className="m-auto max-w-sm rounded-2xl p-6 backdrop:bg-black/40" onCancel={event => { if (busy) event.preventDefault(); }}>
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
