"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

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
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <section className="w-full max-w-sm rounded-2xl border bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold">Forgot your password?</h1>
        <p className="mt-2 text-gray-600">
          Enter your caregiver account email. We will send a link to choose a new password.
        </p>
        <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm font-medium">
            Email
            <input
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              disabled={busy}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="rounded-lg border p-3 text-base font-normal"
            />
          </label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {message && <p role="status" className="text-sm text-green-800">{message}</p>}
          <button type="submit" disabled={busy} className="rounded-lg bg-black p-3 text-white disabled:opacity-60">
            {busy ? "Please wait…" : "Send reset link"}
          </button>
        </form>
        <Link href="/" className="mt-6 inline-block p-1 text-sm underline">
          Back to log in
        </Link>
      </section>
    </main>
  );
}
