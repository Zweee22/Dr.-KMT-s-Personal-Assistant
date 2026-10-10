"use client";

import { useEffect, useState, type FormEvent } from "react";
import CompanionPairingQr from "./companion-pairing-qr";

type Props = { profileId: string };

type AccessStatus = { hasAccessCode: boolean; pairingUrl: string };

async function readAccessResponse(response: Response, fallbackError: string): Promise<Record<string, unknown>> {
  if (!response.headers.get("Content-Type")?.toLowerCase().includes("application/json")) {
    throw new Error(fallbackError);
  }

  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new Error(fallbackError);
  }
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    throw new Error(fallbackError);
  }

  const data = result as Record<string, unknown>;
  if (!response.ok) {
    throw new Error(typeof data.error === "string" && data.error ? data.error : fallbackError);
  }
  return data;
}

async function fetchAccessStatus(profileId: string): Promise<AccessStatus> {
  const response = await fetch(`/api/profiles/${encodeURIComponent(profileId)}/companion-access`, {
    cache: "no-store",
  });
  const result = await readAccessResponse(response, "Could not load Companion access status. Please try again.");
  if (typeof result.hasAccessCode !== "boolean") {
    throw new Error("Could not load Companion access status. Please try again.");
  }
  const hasAccessCode = result.hasAccessCode;
  if (hasAccessCode && (typeof result.pairingId !== "string" || !/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(result.pairingId))) {
    throw new Error("Could not load the Companion pairing link.");
  }
  return {
    hasAccessCode,
    pairingUrl: hasAccessCode ? new URL(`/companion/${result.pairingId}`, (result.pairingOrigin === "https://dr-kmt-s-personal-assistant.vercel.app"
      ? result.pairingOrigin : window.location.origin)).href : "",
  };
}

export default function CompanionAccessSection({ profileId }: Props) {
  const [accessStatus, setAccessStatus] = useState<AccessStatus>({ hasAccessCode: false, pairingUrl: "" });
  const { hasAccessCode, pairingUrl } = accessStatus;
  const [copyMessage, setCopyMessage] = useState("");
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
    setCopyMessage("");
    try {
      setAccessStatus(await fetchAccessStatus(profileId));
    } catch (loadError: unknown) {
      setStatusError(loadError instanceof Error ? loadError.message : "Could not load access status.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    void fetchAccessStatus(profileId)
      .then((status) => { if (active) setAccessStatus(status); })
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
      await readAccessResponse(response, "Could not save Companion access. Please try again.");

      setPin("");
      setConfirmation("");
      setMessage("PIN saved. Changing the PIN keeps the same Companion link. The PIN cannot be displayed later.");
      await loadStatus();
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
      await readAccessResponse(response, "Could not revoke Companion access. Please try again.");
      setAccessStatus({ hasAccessCode: false, pairingUrl: "" });
      setCopyMessage("");
      setIsConfirmingRevoke(false);
      setMessage("Companion access has been revoked.");
    } catch (revokeError: unknown) {
      setError(revokeError instanceof Error ? revokeError.message : "Could not revoke Companion access.");
    } finally {
      setIsRevoking(false);
    }
  };

  const copyLink = async () => {
    setCopyMessage("");
    try {
      await navigator.clipboard.writeText(pairingUrl);
      setCopyMessage("Companion link copied.");
    } catch {
      setCopyMessage("Could not copy automatically. Select the link above and copy it manually.");
    }
  };

  return (
    <section className="mt-5 rounded-xl border p-5" aria-labelledby="companion-access-heading">
      <h3 id="companion-access-heading" className="text-base font-semibold">Companion access</h3>
      <p className="mt-2 text-sm text-gray-600">
        Set a PIN, then share this person’s Companion link. They will need the PIN to pair their device;
        the link alone does not grant access. Give the PIN to them privately.
        Their PIN is not shown again; if it is forgotten, set a new one.
      </p>

      {message && <p role="status" className="mt-4 text-sm text-green-800">{message}</p>}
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
          {hasAccessCode && (
            <div className="mt-4 space-y-3">
              <p className="font-medium text-green-800">Companion access is configured.</p>
              <label className="flex flex-col gap-1 text-sm font-medium">
                Companion pairing link
                <input
                  type="text"
                  readOnly
                  value={pairingUrl}
                  onFocus={(event) => event.currentTarget.select()}
                  className="w-full rounded-lg border p-3 text-sm font-normal"
                />
              </label>
              <button type="button" onClick={() => void copyLink()} disabled={isSaving || isRevoking} className="rounded-lg border px-4 py-2 text-sm disabled:opacity-60">
                Copy link
              </button>
              {copyMessage && <p role="status" className="text-sm text-gray-600">{copyMessage}</p>}
              <CompanionPairingQr key={pairingUrl} pairingUrl={pairingUrl} disabled={isSaving || isRevoking} />
              <p className="text-sm text-gray-600">Changing the PIN keeps this link. Revoking access invalidates it; setting up access again creates a new link.</p>
            </div>
          )}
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
            <button type="submit" disabled={isSaving || isRevoking} className="rounded-lg bg-black px-4 py-3 text-white disabled:opacity-60">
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
                    <button type="button" onClick={() => void revokeAccess()} disabled={isSaving || isRevoking} className="rounded-lg bg-red-700 px-4 py-2 text-sm text-white disabled:opacity-60">
                      {isRevoking ? "Revoking…" : "Revoke access"}
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => setIsConfirmingRevoke(true)} disabled={isSaving || isRevoking} className="rounded-lg border border-red-700 px-4 py-2 text-sm text-red-700 disabled:opacity-60">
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
