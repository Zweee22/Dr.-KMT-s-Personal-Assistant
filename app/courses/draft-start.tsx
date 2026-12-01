"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PlusGlyph } from "@/app/ui/portal/line-art";

export default function DraftStart({ source, manual }: {
  source?: { lessonId: string; version: number; language: string };
  manual?: { topic?: string; language?: string };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function start() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/explore/drafts", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(source ? { action: "adapt", ...source } : { action: "create", ...manual }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      router.push(`/courses/${result.id}`);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not start a draft.");
      setBusy(false);
    }
  }
  if (!source && !manual) return <Link href="/courses/create" className="pt-btn is-primary"><PlusGlyph />Create a lesson</Link>;
  return <>
    <button type="button" className={`pt-btn ${source ? "is-ghost" : "is-soft"}`} disabled={busy} onClick={start}>
      {busy ? "Starting…" : source ? "Adapt this lesson" : "Create from scratch"}
    </button>
    {error && <p className="pt-error-text" role="alert">{error}</p>}
  </>;
}
