"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";

export default function DraftStart({ source }: { source?: { lessonId: string; version: number; language: string } }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function start() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/explore/drafts", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(source ? { action: "adapt", ...source } : { action: "create" }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      router.push(`/courses/${result.id}`);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not start a draft.");
      setBusy(false);
    }
  }
  return <>
    <Button label={source ? "Adapt this lesson" : "Create a lesson"} variant={source ? undefined : "primary"} isDisabled={busy} onClick={start} />
    {error && <Text role="alert">{error}</Text>}
  </>;
}
