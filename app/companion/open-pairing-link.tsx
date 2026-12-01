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
  return <form onSubmit={open} noValidate className="pt-form">
    <PairingLinkField error={error} />
    <button type="submit" className="pt-btn is-primary is-block">Open pairing link</button>
  </form>;
}

/** The link field keeps its own typed value; the form reads it by name on submit. */
function PairingLinkField({ error }: { error: string }) {
  const [value, setValue] = useState("");
  return <div className={`pt-field${error ? " has-error" : ""}`}>
    <label className="pt-label" htmlFor="pairing-link-input">Your family member’s pairing link</label>
    <input id="pairing-link-input" name="link" className="pt-input" value={value} onChange={event => setValue(event.target.value)}
      autoCapitalize="none" autoCorrect="off" autoComplete="off" aria-invalid={!!error || undefined} aria-describedby={error ? "pairing-link-error" : undefined} />
    {error && <p className="pt-error-text" id="pairing-link-error">{error}</p>}
  </div>;
}
