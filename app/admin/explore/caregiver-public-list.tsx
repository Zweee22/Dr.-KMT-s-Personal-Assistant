"use client";

import { useEffect, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";

type Item = { courseId: string; language: "en" | "my"; title: string; author: string; publishedAt: string };
const endpoint = "/api/admin/explore/caregiver-public";

/** Caregivers publish without review; admins can take a lesson down here. */
export default function CaregiverPublicList() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    fetch(endpoint, { cache: "no-store", signal: abort.signal }).then(async response => {
      if (!response.ok) throw new Error();
      setItems((await response.json()).items);
    }).catch(() => { if (!abort.signal.aborted) setError("Caregiver public lessons are unavailable."); });
    return () => abort.abort();
  }, []);

  async function withdraw(courseId: string) {
    setBusy(courseId);
    setError("");
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ courseId }) });
      if (!response.ok) throw new Error((await response.json()).error);
      setItems(current => current?.filter(item => item.courseId !== courseId) ?? null);
    } catch (problem) { setError(problem instanceof Error ? problem.message : "Public status could not be updated."); }
    finally { setBusy(""); }
  }

  return <List hasDividers edge="flush" header={<Heading level={2} accessibilityLevel={2}>Caregiver public lessons</Heading>}>
    {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
    {items && !items.length && <Text type="supporting">No caregiver lessons are public.</Text>}
    {items?.map(item => <ListItem key={item.courseId} label={item.title} href={`/learn/${item.language}/${item.courseId}`}
      description={`By ${item.author} · ${item.language === "my" ? "Burmese" : "English"} · ${item.publishedAt.slice(0, 10)}`}
      endContent={<Button label="Withdraw" variant="ghost" isDisabled={!!busy} onClick={() => void withdraw(item.courseId)} />} />)}
  </List>;
}
