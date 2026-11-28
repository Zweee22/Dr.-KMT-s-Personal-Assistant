"use client";

import { useEffect, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

const endpoint = "/api/admin/explore/public";
export default function PublicEditionControl({ lessonId, language, version, reviewDue }: {
  lessonId: string; language: "en" | "my"; version: number; reviewDue: string;
}) {
  const [reviewed, setReviewed] = useState(false);
  const [publicVersion, setPublicVersion] = useState<number | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    const params = new URLSearchParams({ lessonId, language });
    fetch(`${endpoint}?${params}`, { cache: "no-store", signal: abort.signal }).then(async response => {
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (!abort.signal.aborted) setPublicVersion(data.version);
    }).catch(() => { if (!abort.signal.aborted) setError("Public status is unavailable."); });
    return () => abort.abort();
  }, [lessonId, language]);

  async function change(action: "approve" | "withdraw") {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonId, language, version, action, reviewed }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setPublicVersion(action === "approve" ? version : null);
      setReviewed(false);
      setMessage(action === "approve" ? "Public approval recorded." : "Withdrawn from the public catalogue.");
    } catch (problem) { setError(problem instanceof Error ? problem.message : "Public status could not be updated."); }
    finally { setBusy(false); }
  }

  const active = publicVersion === version;
  const expired = reviewDue < new Date().toISOString().slice(0, 10);
  const newer = typeof publicVersion === "number" && publicVersion > version;
  return <VStack gap={3} hAlign="start">
    {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
    {message && <Text role="status">{message}</Text>}
    {publicVersion !== undefined && (active ? <>
      <Text>{expired ? "Public approval has expired." : "Approved for the public catalogue."}</Text>
      {!expired && <Button href={`/learn/${language}/${lessonId}`} variant="ghost" label="Open public lesson" />}
      <Button label="Withdraw from public" isDisabled={busy} onClick={() => void change("withdraw")} />
    </> : newer ? <Text>A newer edition is approved for the public catalogue.</Text> : expired ? <Text>This edition’s review date has expired.</Text> : <>
      <CheckboxInput label="I reviewed this edition’s text and illustrations for public access."
        value={reviewed} onChange={setReviewed} isDisabled={busy} />
      <Button label="Make public" isDisabled={busy || !reviewed} onClick={() => void change("approve")} />
    </>)}
  </VStack>;
}
