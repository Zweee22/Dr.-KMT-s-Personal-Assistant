"use client";
import { useState, type FormEvent } from "react";

/** Navigation only: the destination still requires the existing PIN and mapping checks. */
export default function OpenPairingLink() {
  const [error, setError] = useState("");
  function open(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get("link");
    try {
      const url = new URL(typeof value === "string" ? value.trim() : "", window.location.origin);
      if (url.origin !== window.location.origin || !/^\/companion\/[A-Za-z0-9_-]{43}$/.test(url.pathname) || url.search || url.hash) throw new Error();
      window.location.replace(url.pathname);
    } catch { setError("Please use the Care Companion pairing link your caregiver provided."); }
  }
  return <form onSubmit={open} className="mt-6 space-y-3">
    <label htmlFor="pairing-link" className="block text-lg font-medium">Caregiver’s pairing link</label>
    <input id="pairing-link" name="link" type="text" required autoCapitalize="none" autoCorrect="off" autoComplete="off" aria-describedby={error ? "link-error" : undefined} className="w-full rounded-xl border border-stone-400 p-3 text-lg" />
    {error && <p id="link-error" role="alert" className="text-lg text-red-800">{error}</p>}
    <button className="min-h-12 w-full rounded-xl bg-teal-800 px-4 py-3 text-lg font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2" type="submit">Open pairing link</button>
  </form>;
}
