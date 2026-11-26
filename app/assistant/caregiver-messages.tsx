"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Mail } from "lucide-react";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { ChatMessage, ChatMessageBubble, ChatMessageList } from "@astryxdesign/core/Chat";
import { Card } from "@astryxdesign/core/Card";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { List, ListItem } from "@astryxdesign/core/List";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import PushToggle from "@/app/push-toggle";
import CompanionBack from "./companion-back";
import { IconTile } from "./learner-home";

type Message = { id: string; from: "parent" | "caregiver"; body: string; createdAt: string };
type Thread = {
  id: string; status: "open" | "resolved"; unread: boolean; createdAt: string; lastMessageAt: string;
  context: { lessonTitle: string; step: number; stepCount: number; question: string; answer: "yes" | "no" | null };
  messages: Message[];
};

/** Burmese strings are a first draft for review (Stage 2 M3). */
const COPY = {
  en: {
    tile: "Messages from my caregiver", tileDetail: "Replies to your help requests.", newReplies: "new",
    update: "Caregiver update", banner: "You have a new message from your caregiver", bannerMany: "new messages from your caregiver", open: "Open",
    title: "Messages from my caregiver", empty: "No messages yet. In a lesson, tap “Ask my caregiver” to send one.",
    loading: "Loading messages…", error: "Messages could not be loaded. Please try again.", retry: "Try again",
    back: "All messages", step: "Step", of: "of", you: "You", caregiver: "Your caregiver", resolved: "Finished",
    reply: "Write a reply", send: "Send", sending: "Sending…", failed: "Not sent. Tap Send to try again.",
    waiting: "Your caregiver will reply when they can.", newReply: "New reply", choose: "Choose a message to read it.",
  },
  my: {
    tile: "စောင့်ရှောက်သူ၏ စာများ", tileDetail: "သင့်အကူအညီတောင်းချက်များအတွက် အဖြေများ။", newReplies: "အသစ်",
    update: "Caregiver update", banner: "စောင့်ရှောက်သူထံမှ စာအသစ် ရောက်နေပါသည်", bannerMany: "စောင့်ရှောက်သူထံမှ စာအသစ်များ", open: "ဖွင့်မယ်",
    title: "စောင့်ရှောက်သူ၏ စာများ", empty: "စာ မရှိသေးပါ။ သင်ခန်းစာထဲတွင် “စောင့်ရှောက်သူကို မေးမယ်” ကို နှိပ်ပြီး ပို့နိုင်ပါသည်။",
    loading: "စာများ ဖွင့်နေသည်…", error: "စာများကို မဖွင့်နိုင်ပါ။ ထပ်ကြိုးစားပါ။", retry: "ထပ်ကြိုးစားမယ်",
    back: "စာအားလုံး", step: "အဆင့်", of: "/", you: "သင်", caregiver: "စောင့်ရှောက်သူ", resolved: "ပြီးဆုံးပြီ",
    reply: "ပြန်စာ ရေးရန်", send: "ပို့မယ်", sending: "ပို့နေသည်…", failed: "မပို့ရသေးပါ။ ထပ်ပို့ရန် “ပို့မယ်” ကို နှိပ်ပါ။",
    waiting: "စောင့်ရှောက်သူက အဆင်ပြေသည့်အချိန် ပြန်ဖြေပါမည်။", newReply: "ပြန်စာအသစ်", choose: "Choose a message to read it.",
  },
} as const;
type Lang = keyof typeof COPY;

export const PARENT_PUSH_TEXT = {
  en: {
    enable: "Notify me when my caregiver replies", disable: "Turn off reply notifications", on: "Notifications are on for this phone.",
    working: "Turning on…", denied: "Notifications are not allowed. You can still check “Messages from my caregiver”.",
    unsupported: "This phone or browser cannot show notifications.", installFirst: "First add Care Companion to your Home Screen, open it from there, then try again.",
    failed: "Could not change notifications. Please try again.",
  },
  my: {
    enable: "စောင့်ရှောက်သူ ပြန်စာပို့လျှင် အသိပေးပါ", disable: "ပြန်စာ အသိပေးချက် ပိတ်ရန်", on: "ဤဖုန်းတွင် အသိပေးချက်များ ဖွင့်ထားပါသည်။",
    working: "ဖွင့်နေသည်…", denied: "အသိပေးချက်ကို ခွင့်မပြုထားပါ။ “စောင့်ရှောက်သူ၏ စာများ” တွင် ဆက်ကြည့်နိုင်ပါသည်။",
    unsupported: "ဤဖုန်း သို့မဟုတ် ဘရောက်ဇာတွင် အသိပေးချက် မပြနိုင်ပါ။", installFirst: "Care Companion ကို Home Screen တွင် အရင်ထည့်ပြီး ထိုနေရာမှဖွင့်၍ ထပ်ကြိုးစားပါ။",
    failed: "အသိပေးချက်ကို မပြောင်းနိုင်ပါ။ ထပ်ကြိုးစားပါ။",
  },
} as const;

/**
 * Home-screen entry with an unread badge. Polls only while mounted.
 * variant "tile": always shown in the tile list. variant "banner": shown at the top of home only
 * while there are unread replies, so a reply is never hidden below the fold on small phones.
 */
export function CaregiverMessagesTile({ language, onOpen, variant = "tile" }: { language: Lang; onOpen: () => void; variant?: "tile" | "banner" }) {
  const t = COPY[language];
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let active = true;
    async function load() {
      // Skip while the screen is hidden (tablet asleep, other app); check again when it returns.
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      try {
        const response = await fetch("/api/companion/help/unread", { cache: "no-store" });
        if (response.ok && active) setUnread(Number((await response.json()).unread) || 0);
      } catch { /* badge is optional */ }
    }
    void load();
    const timer = setInterval(() => void load(), 60_000);
    const onVisible = () => { if (document.visibilityState === "visible") void load(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { active = false; clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, []);
  if (variant === "banner") {
    if (!unread) return null;
    return (
      <Card padding={5} elevation="low" role="status" data-caregiver-messages-banner>
        <HStack gap={4} vAlign="center" hAlign="between" wrap="wrap">
          <HStack gap={4} vAlign="center">
            <IconTile icon={Mail} />
            <VStack gap={1}>
              <Text type="supporting" weight="bold" color="accent" className="uppercase tracking-wide">{t.update}</Text>
              <Text type="large" weight="bold">{unread === 1 ? t.banner : `${unread} ${t.bannerMany}`}</Text>
            </VStack>
          </HStack>
          <Button variant="primary" size="lg" endContent={<Icon icon={ArrowRight} />} label={t.open} onClick={onOpen} />
        </HStack>
      </Card>
    );
  }
  return (
    <ClickableCard label={unread > 0 ? `${t.tile} · ${unread} ${t.newReplies}` : t.tile} onClick={onOpen} padding={5} height="100%" data-caregiver-messages-tile>
      <HStack gap={4} vAlign="center" hAlign="between" height="100%">
        <HStack gap={4} vAlign="center">
          <IconTile icon={Mail} />
          <VStack gap={1}>
            <Text type="large" weight="bold">{t.tile}</Text>
            <Text color="secondary">{t.tileDetail}</Text>
          </VStack>
        </HStack>
        <HStack gap={2} vAlign="center">
          {unread > 0 && <Badge label={`${unread} ${t.newReplies}`} variant="teal" />}
          <Icon icon="chevronRight" color="secondary" />
        </HStack>
      </HStack>
    </ClickableCard>
  );
}

export default function CaregiverMessages({ language }: { language: Lang }) {
  const t = COPY[language];
  const [threads, setThreads] = useState<Thread[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const requestId = useRef<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/companion/help", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const body = await response.json();
      if (!Array.isArray(body.threads)) throw new Error(); // a malformed reply shows the error message, not a crash
      setThreads(body.threads);
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const run = () => { if (active) void load(); };
    run();
    const timer = setInterval(run, 30_000);
    window.addEventListener("focus", run);
    return () => { active = false; clearInterval(timer); window.removeEventListener("focus", run); };
  }, [load]);

  const thread = threads?.find(item => item.id === openId) ?? null;

  async function openThread(item: Thread) {
    setOpenId(item.id);
    setText("");
    setFailed(false);
    requestId.current = null;
    requestAnimationFrame(() => document.getElementById("caregiver-thread-title")?.focus());
    if (item.unread) {
      try {
        await fetch(`/api/companion/help/${encodeURIComponent(item.id)}/read`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
        setThreads(current => current?.map(entry => entry.id === item.id ? { ...entry, unread: false } : entry) ?? current);
      } catch { /* marked read next time */ }
    }
  }

  async function reply() {
    if (!thread || sending || !text.trim()) return;
    setSending(true);
    setFailed(false);
    requestId.current ??= crypto.randomUUID();
    try {
      const response = await fetch(`/api/companion/help/${encodeURIComponent(thread.id)}/messages`, {
        method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text.trim(), requestId: requestId.current }),
      });
      if (!response.ok) throw new Error();
      requestId.current = null;
      setText("");
      await load();
    } catch {
      setFailed(true); // same requestId on retry → no duplicate
    } finally {
      setSending(false);
    }
  }

  if (threads === null) {
    return error
      ? <Banner role="alert" status="error" title={t.error} endContent={<Button label={t.retry} onClick={() => void load()} />} collapsible={false} />
      : <VStack gap={2}><Text role="status" color="secondary">{t.loading}</Text><Skeleton height={120} /></VStack>;
  }

  // Two panes on laptops (list | message, as in the Inbox template); on tablets and phones one at a time, and the
  // open message gets the shell's back arrow. CSS (`lg:`, 1024px) decides which pane shows.
  const list = (
    <VStack gap={5} as="section" aria-labelledby="caregiver-messages-title" className={`w-full lg:w-96 lg:shrink-0 ${thread ? "hidden lg:flex" : ""}`}>
      <Heading level={2} id="caregiver-messages-title" tabIndex={-1} className="max-lg:sr-only">{t.title}</Heading>
      <PushToggle scope="/companion/" script="/companion/sw.js" text={PARENT_PUSH_TEXT[language]} language={language} />
      {error && <Banner role="alert" status="error" title={t.error} collapsible={false} />}
      {threads.length === 0 ? <Text>{t.empty}</Text> : (
        <List hasDividers edge="flush">
          {threads.map(item => (
            <ListItem
              key={item.id}
              isSelected={item.id === openId}
              onClick={() => void openThread(item)}
              label={item.context.lessonTitle}
              description={<VStack gap={1}>
                <Text color="secondary">{t.step} {item.context.step}: {item.context.question}</Text>
                <HStack gap={2} vAlign="center" wrap="wrap">
                  {item.unread && <Token label={t.newReply} color="orange" />}
                  {item.status === "resolved" && <Token label={t.resolved} color="green" />}
                  <Text type="supporting" color="secondary">{new Date(item.lastMessageAt).toLocaleString(language === "my" ? "my-MM" : undefined, { dateStyle: "medium", timeStyle: "short" })}</Text>
                </HStack>
              </VStack>}
            />
          ))}
        </List>
      )}
    </VStack>
  );
  const detail = thread ? (
    <VStack gap={5} as="section" aria-labelledby="caregiver-thread-title" className="min-w-0 flex-1">
      <CompanionBack mobileOnly title={thread.context.lessonTitle} label={t.back} onClick={() => setOpenId(null)} />
      <VStack gap={2}>
        <Heading level={2} id="caregiver-thread-title" tabIndex={-1} className="max-lg:sr-only">{thread.context.lessonTitle}</Heading>
        <Text color="secondary">{t.step} {thread.context.step} {t.of} {thread.context.stepCount}: {thread.context.question}</Text>
      </VStack>
      <ChatMessageList aria-live="polite">
        {thread.messages.map(message => (
          <ChatMessage key={message.id} sender={message.from === "parent" ? "user" : "assistant"} name={message.from === "parent" ? t.you : t.caregiver}>
            <ChatMessageBubble>{message.body}</ChatMessageBubble>
          </ChatMessage>
        ))}
      </ChatMessageList>
      {thread.messages.at(-1)?.from === "parent" && <Text color="secondary">{t.waiting}</Text>}
      <form noValidate onSubmit={event => { event.preventDefault(); void reply(); }}>
        <VStack gap={3}>
          <TextArea label={t.reply} rows={3} maxLength={1000} value={text} isDisabled={sending}
            description={language === "my" ? "စကားဝှက်၊ PIN သို့မဟုတ် တစ်ကြိမ်သုံးကုဒ်များ မပို့ပါနှင့်။" : "Do not send passwords, PINs or one-time codes."} onChange={setText} />
          {failed && <Banner role="alert" status="error" title={t.failed} collapsible={false} />}
          <Button type="submit" variant="primary" size="lg" width="100%" isLoading={sending} isDisabled={!text.trim()} label={t.send} />
        </VStack>
      </form>
    </VStack>
  ) : <VStack className="hidden min-w-0 flex-1 lg:flex"><Text color="secondary">{t.choose}</Text></VStack>;
  return <HStack gap={8} vAlign="start">{list}{detail}</HStack>;
}
