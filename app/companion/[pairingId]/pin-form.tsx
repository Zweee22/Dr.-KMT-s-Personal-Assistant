"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Icon from "@/app/ui/icons";
import PasswordInput from "@/app/ui/password-input";

// One message for every failure on purpose (a guesser must not learn whether the profile is
// already paired), so it names both likely causes in plain words.
const ACCESS_ERROR = "We couldn't connect Care Companion. Please check the PIN. If the PIN is right, Care Companion may already be connected on another phone or tablet: ask your caregiver to set a new PIN.";
// A failed request says nothing about the PIN, so it can be named honestly (and the PIN is kept).
const CONNECTION_ERROR = "We couldn't reach Care Companion. This is a connection problem, not your PIN. Check Wi-Fi or mobile data, then tap Connect again.";

export default function CompanionPinForm({ pairingId }: { pairingId: string }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const pending = useRef(false);

  useEffect(() => {
    if (error && !isSubmitting) input.current?.focus();
  }, [error, isSubmitting]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setIsSubmitting(true);
    setError("");
    try {
      const response = await fetch(`/api/companion/${encodeURIComponent(pairingId)}/redeem`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }), cache: "no-store", credentials: "same-origin", signal: AbortSignal.timeout(20_000),
      });
      if (response.status === 429) {
        setError("Too many tries. Please wait about 15 minutes, or ask your caregiver for help.");
      } else if (response.ok && response.headers.get("content-type")?.includes("application/json")
          && (await response.json()).ok === true) {
        setPin("");
        // Full navigation reads the newly persisted SSR cookie and rechecks the
        // mapping; no client Auth object/profile identifier drives this state.
        window.location.replace(`/companion/${encodeURIComponent(pairingId)}`);
        return;
      } else {
        setError(ACCESS_ERROR);
      }
    } catch {
      setError(CONNECTION_ERROR);
      pending.current = false; setIsSubmitting(false);
      return;
    }
    setPin("");
    setIsSubmitting(false);
    pending.current = false;
  }

  return (
    <>
      <span className="cc-entry-mark" aria-hidden="true"><Icon name="key" /></span>
      <h1 id="companion-heading" className="cc-entry-title">Enter your PIN</h1>
      <p id="pin-help" className="mt-3 text-center text-lg leading-relaxed text-muted">Use the PIN your caregiver or family member gave you.</p>
      <form onSubmit={submit} className="mt-7 flex flex-col gap-4">
        <label htmlFor="companion-pin" className="text-lg font-bold">Your PIN</label>
        <PasswordInput
          ref={input} id="companion-pin" inputMode="numeric" autoComplete="off"
          pattern="[0-9]{4,6}" minLength={4} maxLength={6} required autoFocus
          value={pin} onChange={event => setPin(event.target.value)} disabled={isSubmitting}
          aria-describedby={error ? "pin-help pin-length-help pairing-error" : "pin-help pin-length-help"} aria-invalid={Boolean(error)}
          showLabel="Show PIN" hideLabel="Hide PIN"
          className="cc-field cc-pin-field"
        />
        <p id="pin-length-help" className="text-lg text-muted">Enter your 4–6 digit PIN.</p>
        {error && <p id="pairing-error" role="alert" className="cc-alert text-lg" data-tone="danger">{error}</p>}
        <button type="submit" disabled={isSubmitting} className="cc-btn cc-btn-primary cc-btn-block min-h-14 text-xl">
          {isSubmitting ? "Connecting…" : "Continue"}
        </button>
        {isSubmitting && <p role="status" className="text-lg text-muted">Connecting Care Companion…</p>}
      </form>
    </>
  );
}
