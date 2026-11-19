"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import AuthShell from "@/app/ui/auth-shell";
import Icon from "@/app/ui/icons";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/auth/password-recovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = (await response.json().catch(() => ({}))) as { message?: string; error?: string };
      if (response.ok && result.message) {
        setMessage(result.message);
        setEmail("");
      } else {
        setError(result.error ?? "Unable to request a reset link. Please try again.");
      }
    } catch {
      setError("Unable to request a reset link. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <p className="cc-eyebrow">Caregiver account</p>
      <h1 className="mt-1">Forgot your password?</h1>
      <p className="mt-2 text-muted">
        Enter your caregiver account email. We will send a link to choose a new password.
      </p>
      <form onSubmit={submit} className="mt-6 flex flex-col gap-5">
        <label className="cc-label">
          Email
          <input
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            disabled={busy}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="cc-field cc-field-lg"
          />
        </label>
        {error && <p role="alert" className="cc-alert" data-tone="danger">{error}</p>}
        {message && <p role="status" className="cc-alert" data-tone="ok">{message}</p>}
        <button type="submit" disabled={busy} className="cc-btn cc-btn-primary cc-btn-block cc-field-lg">
          {busy ? "Please wait…" : "Send reset link"}
        </button>
      </form>
      <Link href="/" className="cc-link cc-link-target mt-4 gap-2">
        <Icon name="arrowLeft" size={20} /> Back to log in
      </Link>
    </AuthShell>
  );
}
