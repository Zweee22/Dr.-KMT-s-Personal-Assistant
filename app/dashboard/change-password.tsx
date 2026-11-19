"use client";

import { FormEvent, useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import PasswordInput from "@/app/ui/password-input";

const MIN_LENGTH = 8;

/** Lets a signed-in email account change its own password. Never changes approval status. */
export default function ChangePassword() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setMessage("");
    if (next.length < MIN_LENGTH) {
      setError(`The new password must be at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (next !== confirmation) {
      setError("The new passwords do not match.");
      return;
    }
    if (next === current) {
      setError("Choose a new password that is different from the current one.");
      return;
    }
    setBusy(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { data, error: userError } = await supabase.auth.getUser();
      const email = data.user?.email;
      if (userError || !email || data.user?.is_anonymous) {
        setError("Your session could not be verified. Log out, log in again and retry.");
        return;
      }
      // Confirm the current password before allowing a change.
      const verified = await supabase.auth.signInWithPassword({ email, password: current });
      if (verified.error) {
        setError("The current password is incorrect.");
        return;
      }
      const updated = await supabase.auth.updateUser({ password: next });
      if (updated.error) {
        setError(`The password could not be changed. ${updated.error.message}`);
        return;
      }
      setCurrent("");
      setNext("");
      setConfirmation("");
      setMessage("Your password has been changed. Use the new password next time you log in.");
    } catch {
      setError("Unable to change the password. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const field = (label: string, value: string, set: (value: string) => void, autoComplete: string, id: string) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="cc-label">{label}</label>
      <PasswordInput
        id={id}
        required
        autoComplete={autoComplete}
        disabled={busy}
        value={value}
        onChange={(event) => set(event.target.value)}
        className="cc-field cc-field-lg"
      />
    </div>
  );

  return (
    <form onSubmit={submit} className="mt-4 flex max-w-md flex-col gap-4">
      {field("Current password", current, setCurrent, "current-password", "account-current-password")}
      {field("New password", next, setNext, "new-password", "account-new-password")}
      {field("Confirm new password", confirmation, setConfirmation, "new-password", "account-confirm-password")}
      {error && <p role="alert" className="cc-alert" data-tone="danger">{error}</p>}
      {message && <p role="status" className="cc-alert" data-tone="ok">{message}</p>}
      <button type="submit" disabled={busy} className="cc-btn cc-btn-primary self-start">
        {busy ? "Please wait…" : "Change password"}
      </button>
    </form>
  );
}
