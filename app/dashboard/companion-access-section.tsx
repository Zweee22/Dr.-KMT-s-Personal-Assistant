"use client";

import { useEffect, useState, type FormEvent } from "react";
import PasswordField from "@/app/ui/password-field";
import CompanionPairingQr from "./companion-pairing-qr";
import { PRODUCTION_ORIGIN } from "@/lib/production-origin";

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
    pairingUrl: hasAccessCode ? new URL(`/companion/${result.pairingId}`, (result.pairingOrigin === PRODUCTION_ORIGIN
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

  const off = isSaving || isRevoking;
  return (
    <div className="pt-stack is-loose">
      <section className="pt-panel pt-stack" aria-labelledby="access-title">
        <div className="pt-stack is-tight">
          <h2 className="pt-h2" id="access-title">Companion access</h2>
          <p className="pt-text">Set a PIN, then share this person’s Companion link. They need the PIN to connect; the link alone does not grant access.</p>
          <details className="pt-about"><summary>More about the PIN</summary>
            <p className="pt-text">Give the PIN to them privately. Their PIN is not shown again; if it is forgotten, set a new one.</p>
          </details>
        </div>
        {message && <p className="pt-notice is-ok" role="status">{message}</p>}
        {isLoading ? <p className="pt-meta" role="status">Checking access…</p>
          : statusError ? <div className="pt-stack">
            <p className="pt-notice is-error" role="alert">{statusError}</p>
            <div className="pt-row"><button type="button" className="pt-btn is-soft" onClick={() => void loadStatus()}>Try again</button></div>
          </div>
          : hasAccessCode ? <div className="pt-access">
            <div className="pt-stack">
              <span className="pt-tag">Companion access is set up</span>
              <div className="pt-field">
                <label className="pt-label" htmlFor="pairing-link">Companion pairing link</label>
                <input id="pairing-link" className="pt-input" readOnly value={pairingUrl} onChange={() => {}} onFocus={(event) => event.currentTarget.select()} />
              </div>
              <div className="pt-row"><button type="button" className="pt-btn is-soft" onClick={() => void copyLink()} disabled={off}>Copy link</button></div>
              {copyMessage && <p className="pt-meta" role="status">{copyMessage}</p>}
              <p className="pt-hint">Changing the PIN keeps this link. Revoking access invalidates it; setting up access again creates a new link.</p>
            </div>
            <CompanionPairingQr key={pairingUrl} pairingUrl={pairingUrl} disabled={off} />
          </div> : null}
      </section>

      {!isLoading && !statusError && <form onSubmit={savePin} noValidate className="pt-panel pt-form" aria-labelledby="pin-title">
        <div className="pt-stack is-tight">
          <h2 className="pt-h3" id="pin-title">{hasAccessCode ? "Change the PIN" : "Set up access with a PIN"}</h2>
          <p className="pt-hint">Use 4 to 6 numbers.</p>
        </div>
        <div className="pt-form-row">
          <PasswordField label={hasAccessCode ? "New PIN" : "Choose a PIN"} inputMode="numeric" autoComplete="new-password" showLabel="Show PIN" size="md" value={pin} onChange={(value) => setPin(value.replace(/\D/g, "").slice(0, 6))} />
          <PasswordField label="Confirm PIN" inputMode="numeric" autoComplete="new-password" showLabel="Show PIN" size="md" value={confirmation} onChange={(value) => setConfirmation(value.replace(/\D/g, "").slice(0, 6))} />
        </div>
        {error && <p className="pt-notice is-error" role="alert">{error}</p>}
        <div className="pt-row"><button type="submit" className="pt-btn is-primary" disabled={isRevoking || isSaving}>{hasAccessCode ? "Set new PIN" : "Save PIN"}</button></div>
      </form>}

      {hasAccessCode && !isLoading && <section className="pt-panel pt-stack" aria-labelledby="revoke-title">
        <h2 className="pt-h3" id="revoke-title">Revoke access</h2>
        {isConfirmingRevoke ? <>
          <p className="pt-text">This immediately removes this person’s Companion access. Continue?</p>
          <div className="pt-row">
            <button type="button" className="pt-btn is-ghost" onClick={() => setIsConfirmingRevoke(false)}>Cancel</button>
            <button type="button" className="pt-btn is-danger" onClick={() => void revokeAccess()} disabled={off}>Revoke access</button>
          </div>
        </> : <>
          <p className="pt-text">Their device will be disconnected and the link stops working.</p>
          <div className="pt-row"><button type="button" className="pt-btn is-danger" onClick={() => setIsConfirmingRevoke(true)} disabled={off}>Revoke access</button></div>
        </>}
      </section>}
    </div>
  );
}
