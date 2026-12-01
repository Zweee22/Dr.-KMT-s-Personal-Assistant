"use client";

import { useState } from "react";
import { Notice, SelectField } from "@/app/ui/portal/kit";
import { HeartGlyph, ShareArt } from "@/app/ui/portal/line-art";

type Recipient = { id: string; name: string; language: string };

export default function HouseholdShare({ lessonId, version, language }: {
  lessonId: string;
  version: number;
  language: string;
}) {
  const [recipients, setRecipients] = useState<Recipient[] | null>(null);
  const [recipientId, setRecipientId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const recipient = recipients?.find(person => person.id === recipientId);

  async function chooseRecipient() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/explore/course-library", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const data: { recipients: Recipient[] } = await response.json();
      const matches = data.recipients.filter(person => person.language === language);
      setRecipients(matches);
      setRecipientId(matches.length === 1 ? matches[0].id : "");
    } catch {
      setError("Could not load your household. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    if (!recipient) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/profiles/${encodeURIComponent(recipient.id)}/explore`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonId, version }),
      });
      if (!response.ok) throw new Error();
      setRecipients(null);
      setMessage(`Lesson shared with ${recipient.name}.`);
    } catch {
      setError("Could not share this lesson. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="pt-panel is-tint" aria-labelledby="share-title">
    <div className="pt-make">
      <ShareArt />
      <div className="pt-stack">
        <div className="pt-stack is-tight">
          <h2 className="pt-h2" id="share-title">Share with someone you care for</h2>
          <p className="pt-text">They will find it in their Care Companion lessons.</p>
        </div>
        {recipients === null ? <div className="pt-row">
          <button type="button" className="pt-btn is-primary" disabled={busy} onClick={chooseRecipient}>
            <HeartGlyph />{busy ? "Loading your household…" : "Share with your household"}
          </button>
        </div> : <>
          {recipients.length > 1 && <SelectField label="Share with" value={recipientId} disabled={busy}
            options={[{ value: "", label: "Choose a person" }, ...recipients.map(person => ({ value: person.id, label: person.name }))]}
            onChange={setRecipientId} />}
          {!recipients.length && <p className="pt-text">No one you manage uses this lesson’s language.</p>}
          <div className="pt-row">
            <button type="button" className="pt-btn is-primary" disabled={busy || !recipient} onClick={share}>
              {recipient ? `Share with ${recipient.name}` : "Share lesson"}
            </button>
            <button type="button" className="pt-btn is-ghost" disabled={busy} onClick={() => { setRecipients(null); setError(""); }}>Cancel</button>
          </div>
        </>}
        {error && <Notice tone="error" title={error} />}
        {message && <Notice tone="ok" title={message} />}
      </div>
    </div>
  </section>;
}
