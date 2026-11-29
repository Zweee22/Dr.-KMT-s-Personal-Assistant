"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import AdaptiveExplore from "@/app/assistant/explore-adaptive";
import type { ExploreResult } from "@/lib/explore";
import "@/app/assistant/parent-chat.css";

type Edition = { id: string; version: number; language: "en" | "my"; archived: boolean; eligible: boolean; preview: ExploreResult | null };
type Recipient = { id: string; name: string; language: string; grant: string | null; editionId: string | null };
type Action = "share" | "withdraw" | "archive" | "revise";

export default function PublishedCourse({ courseId, editions, recipients, hasDraft }: { courseId: string; editions: Edition[]; recipients: Recipient[]; hasDraft: boolean }) {
  const router = useRouter();
  const latest = editions[0];
  const [selected, setSelected] = useState(latest.id);
  const edition = editions.find(item => item.id === selected) ?? latest;
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirm, setConfirm] = useState<{ action: Action; recipient?: Recipient; title: string; description: string } | null>(null);

  async function perform(action: Action, recipient?: Recipient) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/explore/private/${courseId}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, edition: action === "withdraw" ? recipient?.editionId : edition.id,
          profile: recipient?.id, grant: recipient?.grant }),
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error);
      }
      if (action === "revise") router.push(`/courses/${courseId}`);
      else {
        setNotice(action === "archive" ? "Course archived." : action === "withdraw" ? "Access withdrawn." : "Household access updated.");
        router.refresh();
      }
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not complete the action.");
    } finally { setBusy(false); }
  }

  return <VStack gap={4}>
    <Text>{latest.archived ? "Archived" : "Published privately. Share it below to give a household member access."}</Text>
    {error && <Text role="alert">{error}</Text>}
    {notice && <Text role="status">{notice}</Text>}
    {editions.length > 1 && <Selector label="Published edition" value={edition.id} isDisabled={busy}
      options={editions.map(item => ({ value: item.id, label: item.id === latest.id ? "Latest edition" : `Edition ${item.version}` }))}
      onChange={value => { if (value) setSelected(value); setPreview(false); }} />}
    <HStack gap={2} wrap="wrap">
      <Button label={preview ? "Close preview" : "Preview published lesson"} isDisabled={!edition.preview || busy} onClick={() => setPreview(!preview)} />
      {!latest.archived && <Button label={hasDraft ? "Continue draft" : "Revise lesson"} isDisabled={busy} onClick={() => { if (hasDraft) router.push(`/courses/${courseId}`); else void perform("revise"); }} />}
      {!latest.archived && <Button label="Archive course" variant="destructive" isDisabled={busy} onClick={() => setConfirm({
        action: "archive", title: "Archive this course?", description: "Everyone will lose access to all editions, including saved copies. The course history will be kept.",
      })} />}
    </HStack>
    {!edition.eligible && !edition.archived && <Text>This edition needs review before it can be shared.</Text>}
    {preview && edition.preview && <section data-parent-chat="true" data-preview-frame aria-label="Lesson preview">
      <AdaptiveExplore key={edition.id} active preview scope="private-edition-preview" lesson={edition.preview} language={edition.language}
        publicMediaBase={`/api/explore/private/media/${edition.id}`} onExit={() => setPreview(false)} />
    </section>}
    <Heading level={2}>Household access</Heading>
    {!recipients.length && <Text>No household members are available.</Text>}
    <List hasDividers>{recipients.map(person => {
      const pinned = editions.find(item => item.id === person.editionId);
      const canShare = !latest.archived && edition.eligible && person.language === edition.language && person.editionId !== edition.id;
      return <ListItem key={person.id} label={person.name}
        description={!pinned || latest.archived || !pinned.eligible || person.language !== pinned.language
          ? "No current access" : pinned.id === latest.id ? "Using the latest edition" : `Using earlier edition ${pinned.version}`}
        endContent={<HStack gap={2} wrap="wrap">
          {canShare && <Button label={pinned ? "Update access" : "Share lesson"} isDisabled={busy} onClick={() => {
            if (!pinned) { void perform("share", person); return; }
            setConfirm({ action: "share", recipient: person, title: "Update this person’s access?",
              description: "They will receive the selected edition. Their saved copy of the earlier edition will no longer open." });
          }} />}
          {pinned && !latest.archived && <Button label="Withdraw access" isDisabled={busy} onClick={() => setConfirm({
            action: "withdraw", recipient: person, title: "Withdraw this person’s access?",
            description: "They will lose access to the lesson, including any saved copy and their place in it.",
          })} />}
        </HStack>} />;
    })}</List>
    <AlertDialog isOpen={!!confirm} onOpenChange={open => { if (!open) setConfirm(null); }}
      title={confirm?.title ?? ""} description={confirm?.description ?? ""}
      actionLabel={confirm?.action === "archive" ? "Archive course" : confirm?.action === "share" ? "Update access" : "Withdraw access"}
      actionVariant={confirm?.action === "share" ? "primary" : "destructive"}
      onAction={() => { if (confirm) void perform(confirm.action, confirm.recipient); setConfirm(null); }} />
  </VStack>;
}
