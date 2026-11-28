"use client";

import { useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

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

  return <VStack gap={2}>
    {recipients === null ? <HStack>
      <Button label="Share with your household" isDisabled={busy} onClick={chooseRecipient} />
    </HStack> : <>
      {recipients.length > 1 && <Selector label="Share with" value={recipientId} isDisabled={busy}
        options={recipients.map(person => ({ value: person.id, label: person.name }))}
        onChange={id => setRecipientId(id ?? "")} />}
      {!recipients.length && <Text>No one you manage uses this lesson’s language.</Text>}
      <HStack gap={2} wrap="wrap">
        <Button variant="primary" label={recipient ? `Share with ${recipient.name}` : "Share lesson"}
          isDisabled={busy || !recipient} onClick={share} />
        <Button label="Cancel" isDisabled={busy} onClick={() => { setRecipients(null); setError(""); }} />
      </HStack>
    </>}
    {error && <Text role="alert">{error}</Text>}
    {message && <Text role="status">{message}</Text>}
  </VStack>;
}
