"use client";
import { useState, type FormEvent } from "react";

/** Navigation only: the destination still requires the existing PIN and mapping checks. */
export default function OpenPairingLink() {
  const [error, setError] = useState("");
  function open(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get("link");
    let url: URL;
    try {
      url = new URL(typeof value === "string" ? value.trim() : "", window.location.origin);
    } catch {
      setError("Please paste the complete pairing link your family member gave you.");
      return;
    }
    // Match the caregiver's canonical identifier format. Navigate locally only;
    // a preview/other deployment link must never become an external redirect.
    if (!/^https?:$/.test(url.protocol) || url.username || url.password
        || !/^\/companion\/[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(url.pathname)
        || url.search || url.hash) {
      setError("Please paste the complete pairing link your family member gave you.");
      return;
    }
    if (url.origin !== window.location.origin) {
      setError("This link is for a different Care Companion address. Ask your family member for a link from the same address as this app.");
      return;
    }
    setError("");
    window.location.replace(url.pathname);
  }
  return <form onSubmit={open} className="mt-6 space-y-3">
    <label htmlFor="pairing-link" className="block text-lg font-medium">Your family member’s pairing link</label>
    <input id="pairing-link" name="link" type="text" required autoCapitalize="none" autoCorrect="off" autoComplete="off" aria-describedby={error ? "link-error" : undefined} className="w-full rounded-xl border border-stone-400 p-3 text-lg" />
    {error && <p id="link-error" role="alert" className="text-lg text-red-800">{error}</p>}
    <button className="min-h-12 w-full rounded-xl bg-teal-800 px-4 py-3 text-lg font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2" type="submit">Open pairing link</button>
  </form>;
}
