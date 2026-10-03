"use client";

import { useEffect, useState, type FormEvent } from "react";

type Props = { profileId: string };

async function fetchAccessStatus(profileId: string): Promise<boolean> {
  const response = await fetch(`/api/profiles/${encodeURIComponent(profileId)}/companion-access`, {
    cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Could not load access status.");
  return result.hasAccessCode === true;
}

export default function CompanionAccessSection({ profileId }: Props) {
  const [hasAccessCode, setHasAccessCode] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [isConfirmingRevoke, setIsConfirmingRevoke] = useState(false);
  const [pin, setPin] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [statusError, setStatusError] = useState("");
  const [message, setMessage] = useState("");

  const loadStatus = async () => {
    setIsLoading(true);
    setStatusError("");
    try {
      setHasAccessCode(await fetchAccessStatus(profileId));
    } catch (loadError: unknown) {
      setStatusError(loadError instanceof Error ? loadError.message : "Could not load access status.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    void fetchAccessStatus(profileId)
      .then((hasCode) => { if (active) setHasAccessCode(hasCode); })
      .catch((loadError: unknown) => {
        if (active) setStatusError(loadError instanceof Error ? loadError.message : "Could not load access status.");
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [profileId]);

  const savePin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!/^[0-9]{4,6}$/.test(pin)) {
      setError("Use 4 to 6 numbers for the PIN.");
      return;
    }
    if (pin !== confirmation) {
      setError("The PINs do not match.");
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch(`/api/profiles/${encodeURIComponent(profileId)}/companion-access`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin, confirmation }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save Companion access.");

      setHasAccessCode(true);
      setPin("");
      setConfirmation("");
      setMessage("Companion access is active. The PIN cannot be displayed later. If it is forgotten, you can set a new PIN.");
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : "Could not save Companion access.");
    } finally {
      setIsSaving(false);
    }
  };

  const revokeAccess = async () => {
    setError("");
    setMessage("");
    setIsRevoking(true);
    try {
      const response = await fetch(`/api/profiles/${encodeURIComponent(profileId)}/companion-access`, {
        method: "DELETE",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not revoke Companion access.");
      setHasAccessCode(false);
      setIsConfirmingRevoke(false);
      setMessage("Companion access has been revoked.");
    } catch (revokeError: unknown) {
      setError(revokeError instanceof Error ? revokeError.message : "Could not revoke Companion access.");
    } finally {
      setIsRevoking(false);
    }
  };

  return (
    <section className="mt-5 rounded-xl border p-5" aria-labelledby="companion-access-heading">
      <h3 id="companion-access-heading" className="text-base font-semibold">Companion access</h3>
      <p className="mt-2 text-sm text-gray-600">
        Set a PIN for this person to open their Companion. Give the PIN to them privately.
        Their PIN is not shown again; if it is forgotten, set a new one.
      </p>

      {isLoading ? (
        <p role="status" className="mt-4 text-sm text-gray-600">Checking access…</p>
      ) : statusError ? (
        <div className="mt-4 space-y-3">
          <p role="alert" className="text-sm text-red-700">{statusError}</p>
          <button type="button" onClick={() => void loadStatus()} className="rounded-lg border px-4 py-2 text-sm">
            Try again
          </button>
        </div>
      ) : (
        <>
          {hasAccessCode && <p className="mt-4 font-medium text-green-800">Companion access is active.</p>}
          <form onSubmit={savePin} className="mt-5 max-w-md space-y-4">
            <label className="flex flex-col gap-1 text-sm font-medium">
              {hasAccessCode ? "New PIN" : "Choose a PIN"}
              <input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                pattern="[0-9]{4,6}"
                maxLength={6}
                minLength={4}
                required
                value={pin}
                onChange={(event) => setPin(event.target.value)}
                className="rounded-lg border p-3 text-base font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Confirm PIN
              <input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                pattern="[0-9]{4,6}"
                maxLength={6}
                minLength={4}
                required
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                className="rounded-lg border p-3 text-base font-normal"
              />
            </label>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            {message && <p role="status" className="text-sm text-green-800">{message}</p>}
            <button type="submit" disabled={isSaving} className="rounded-lg bg-black px-4 py-3 text-white disabled:opacity-60">
              {isSaving ? "Saving…" : hasAccessCode ? "Set new PIN" : "Save PIN"}
            </button>
          </form>

          {hasAccessCode && (
            <div className="mt-6 border-t pt-4">
              {isConfirmingRevoke ? (
                <div className="space-y-3">
                  <p className="text-sm">This immediately removes this person’s Companion access. Continue?</p>
                  <div className="flex gap-3">
                    <button type="button" onClick={() => setIsConfirmingRevoke(false)} className="rounded-lg border px-4 py-2 text-sm">
                      Cancel
                    </button>
                    <button type="button" onClick={() => void revokeAccess()} disabled={isRevoking} className="rounded-lg bg-red-700 px-4 py-2 text-sm text-white disabled:opacity-60">
                      {isRevoking ? "Revoking…" : "Revoke access"}
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => setIsConfirmingRevoke(true)} className="rounded-lg border border-red-700 px-4 py-2 text-sm text-red-700">
                  Revoke access
                </button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
