"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { ArrowLeft } from "lucide-react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { ChatMessage, ChatMessageBubble, ChatMessageList } from "@astryxdesign/core/Chat";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import PushToggle from "@/app/push-toggle";

const CAREGIVER_PUSH_TEXT = {
  enable: "Turn on notifications on this device", disable: "Turn off notifications on this device", on: "You will get a notification for new help requests.",
  working: "Turning on…", denied: "Notifications are blocked for this site in your browser settings.",
  unsupported: "This browser cannot show notifications.", installFirst: "On iPhone: tap Share → Add to Home Screen, open the dashboard from the Home Screen, then turn notifications on.",
  failed: "Could not change notifications. Please try again.",
};

type Message = { id: string; from: "parent" | "caregiver"; body: string; createdAt: string };
type Thread = {
  id: string; status: "open" | "resolved"; unread: boolean; createdAt: string; lastMessageAt: string;
  context: { lessonTitle: string; step: number; stepCount: number; question: string; answer: "yes" | "no" | null; shownInstruction: string | null; device: string };
  messages: Message[];
};

const when = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/** Header badge: unread help requests across all of this caregiver's people. */
export function HelpRequestsBadge({ onOpen }: { onOpen: (profileId: string) => void }) {
  const [state, setState] = useState<{ unread: number; byProfile: Record<string, number> }>({ unread: 0, byProfile: {} });
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch("/api/caregiver/help/unread", { cache: "no-store" });
        if (response.ok && active) setState(await response.json());
      } catch { /* optional */ }
    }
    void load();
    const timer = setInterval(() => void load(), 60_000);
    window.addEventListener("focus", load);
    return () => { active = false; clearInterval(timer); window.removeEventListener("focus", load); };
  }, []);
  if (!state.unread) return null;
  const first = Object.keys(state.byProfile)[0];
  return <Button label="Help requests" endContent={<Badge label={state.unread} variant="error" />} onClick={() => first && onOpen(first)} />;
}

export default function HelpRequestsSection({ profileId, personName }: { profileId: string; personName: string }) {
  const [threads, setThreads] = useState<Thread[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const requestId = useRef<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/profiles/${encodeURIComponent(profileId)}/help`, { cache: "no-store" });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error ?? "Could not load help requests.");
      setThreads(body.threads);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load help requests.");
    }
  }, [profileId]);

  useEffect(() => {
    let active = true;
    const run = () => { if (active) void load(); };
    run();
    const timer = setInterval(run, 30_000);
    return () => { active = false; clearInterval(timer); };
  }, [load]);

  const thread = threads?.find(item => item.id === openId) ?? null;
  const base = `/api/profiles/${encodeURIComponent(profileId)}/help`;

  async function post(path: string, body: object) {
    const response = await fetch(path, { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error ?? "Something went wrong. Please try again.");
    return result;
  }

  async function open(item: Thread) {
    setOpenId(item.id);
    setText("");
    setError("");
    requestId.current = null;
    if (item.unread) {
      try {
        await post(`${base}/${item.id}/read`, {});
        setThreads(current => current?.map(entry => entry.id === item.id ? { ...entry, unread: false } : entry) ?? current);
      } catch { /* retried next time */ }
    }
  }

  async function reply() {
    if (!thread || busy || !text.trim()) return;
    setBusy(true);
    setError("");
    requestId.current ??= crypto.randomUUID();
    try {
      await post(`${base}/${thread.id}/messages`, { message: text.trim(), requestId: requestId.current });
      requestId.current = null;
      setText("");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Reply not sent. Try again."); // same requestId → no duplicate
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(status: "open" | "resolved") {
    if (!thread || busy) return;
    setBusy(true);
    try {
      await post(`${base}/${thread.id}/status`, { status });
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update.");
    } finally {
      setBusy(false);
    }
  }

  if (threads === null) {
    return error ? <Banner role="alert" status="error" title={error} collapsible={false} /> : <Text role="status" color="secondary">Loading help requests…</Text>;
  }

  if (thread) {
    const c = thread.context;
    return (
      <Card padding={6}>
        <VStack gap={5}>
          <HStack><Button variant="ghost" label="All help requests" icon={<Icon icon={ArrowLeft} />} onClick={() => setOpenId(null)} /></HStack>
          <HStack gap={2} vAlign="center" wrap="wrap" justify="between">
            <Heading level={3} accessibilityLevel={2}>{c.lessonTitle}</Heading>
            <Token label={thread.status === "open" ? "Open" : "Resolved"} color={thread.status === "open" ? "orange" : "green"} />
          </HStack>
          <Banner status="info" title={`Where ${personName} was`} collapsible={false}>
            <VStack gap={1}>
              <Text>Step {c.step} of {c.stepCount}: {c.question}</Text>
              {c.answer && <Text>They answered: <Text weight="bold">{c.answer === "yes" ? "Yes" : "No"}</Text></Text>}
              {c.shownInstruction && <Text color="secondary">Instruction shown: “{c.shownInstruction}”</Text>}
              {c.device !== "unknown" && <Text color="secondary">Device: {c.device === "iphone" ? "iPhone" : "Android"}</Text>}
            </VStack>
          </Banner>
          <ChatMessageList aria-label="Conversation">
            {thread.messages.map(message => (
              <ChatMessage key={message.id} sender={message.from === "parent" ? "assistant" : "user"} name={message.from === "parent" ? personName : "You"} metadata={when(message.createdAt)}>
                <ChatMessageBubble>{message.body}</ChatMessageBubble>
              </ChatMessage>
            ))}
          </ChatMessageList>
          <form noValidate onSubmit={event => { event.preventDefault(); void reply(); }}>
            <VStack gap={3}>
              <TextArea label="Your reply" rows={3} maxLength={1000} placeholder="Short, simple steps work best." value={text} isDisabled={busy} onChange={setText} />
              {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
              <HStack gap={2} wrap="wrap">
                <Button type="submit" variant="primary" isLoading={busy} isDisabled={!text.trim()} label="Send reply" />
                {thread.status === "open"
                  ? <Button isDisabled={busy} onClick={() => void setStatus("resolved")} label="Mark resolved" />
                  : <Button isDisabled={busy} onClick={() => void setStatus("open")} label="Reopen" />}
              </HStack>
            </VStack>
          </form>
        </VStack>
      </Card>
    );
  }

  const ordered = [...threads].sort((a, b) => Number(b.unread) - Number(a.unread) || Number(a.status === "resolved") - Number(b.status === "resolved"));
  return (
    <Card padding={6}>
      <VStack gap={4}>
        <VStack gap={1}>
          <Heading level={3} accessibilityLevel={2}>Help requests from {personName}</Heading>
          <Text color="secondary">Sent from a lesson step. {personName} sees your replies in “Messages from my caregiver”.</Text>
        </VStack>
        <PushToggle scope="/dashboard/" script="/dashboard/sw.js" text={CAREGIVER_PUSH_TEXT} className="mt-3 text-sm" />
        {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
        {ordered.length === 0 ? <Text color="secondary">No help requests yet.</Text> : (
          <List hasDividers edge="flush">
            {ordered.map(item => (
              <ListItem
                key={item.id}
                onClick={() => void open(item)}
                label={item.context.lessonTitle}
                description={<Text color="secondary">Step {item.context.step}: {item.context.question} — “{item.messages.at(-1)?.body ?? ""}”</Text>}
                endContent={<VStack gap={1} hAlign="end">{item.unread && <Token label="New" color="orange" />}<Text type="supporting" color="secondary">{item.status === "resolved" ? "Resolved · " : ""}{when(item.lastMessageAt)}</Text></VStack>}
              />
            ))}
          </List>
        )}
      </VStack>
    </Card>
  );
}
