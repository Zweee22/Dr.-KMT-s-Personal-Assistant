"use client";
import { Skeleton } from "@/app/ui/states/state-views";

import { useCallback, useEffect, useRef, useState } from "react";
import PushToggle from "@/app/push-toggle";
import Icon from "@/app/ui/icons";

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
    banner: "You have a new message from your caregiver", bannerMany: "new messages from your caregiver", open: "Open",
    title: "Messages from my caregiver", empty: "No messages yet. In a lesson, tap “Ask my caregiver” to send one.",
    loading: "Loading messages…", error: "Messages could not be loaded. Please try again.", retry: "Try again",
    back: "All messages", step: "Step", of: "of", you: "You", caregiver: "Your caregiver", resolved: "Finished",
    reply: "Write a reply", send: "Send", sending: "Sending…", failed: "Not sent. Tap Send to try again.",
    waiting: "Your caregiver will reply when they can.", newReply: "New reply",
  },
  my: {
    tile: "စောင့်ရှောက်သူ၏ စာများ", tileDetail: "သင့်အကူအညီတောင်းချက်များအတွက် အဖြေများ။", newReplies: "အသစ်",
    banner: "စောင့်ရှောက်သူထံမှ စာအသစ် ရောက်နေပါသည်", bannerMany: "စောင့်ရှောက်သူထံမှ စာအသစ်များ", open: "ဖွင့်မယ်",
    title: "စောင့်ရှောက်သူ၏ စာများ", empty: "စာ မရှိသေးပါ။ သင်ခန်းစာထဲတွင် “စောင့်ရှောက်သူကို မေးမယ်” ကို နှိပ်ပြီး ပို့နိုင်ပါသည်။",
    loading: "စာများ ဖွင့်နေသည်…", error: "စာများကို မဖွင့်နိုင်ပါ။ ထပ်ကြိုးစားပါ။", retry: "ထပ်ကြိုးစားမယ်",
    back: "စာအားလုံး", step: "အဆင့်", of: "/", you: "သင်", caregiver: "စောင့်ရှောက်သူ", resolved: "ပြီးဆုံးပြီ",
    reply: "ပြန်စာ ရေးရန်", send: "ပို့မယ်", sending: "ပို့နေသည်…", failed: "မပို့ရသေးပါ။ ထပ်ပို့ရန် “ပို့မယ်” ကို နှိပ်ပါ။",
    waiting: "စောင့်ရှောက်သူက အဆင်ပြေသည့်အချိန် ပြန်ဖြေပါမည်။", newReply: "ပြန်စာအသစ်",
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
      <button type="button" onClick={onOpen} className="caregiver-banner" data-caregiver-messages-banner>
        <span aria-hidden="true" className="caregiver-banner-icon"><Icon name="mail" size={26} /></span>
        <span>{unread === 1 ? t.banner : `${unread} ${t.bannerMany}`}</span>
        <strong>{t.open} <Icon name="arrowRight" size={20} /></strong>
      </button>
    );
  }
  return (
    <button type="button" onClick={onOpen} data-caregiver-messages-tile data-tone="teal">
      <span aria-hidden="true" className="learning-action-icon"><Icon name="mail" size={28} /></span>
      <span><strong>{t.tile}</strong>{unread > 0 && <span className="caregiver-unread"> · {unread} {t.newReplies}</span>}</span>
      <span aria-hidden="true" className="learning-action-arrow"><Icon name="chevronRight" size={24} /></span>
    </button>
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
      ? <section className="caregiver-messages"><p role="alert">{t.error}</p><button type="button" className="explore-secondary" onClick={() => void load()}>{t.retry}</button></section>
      : <section className="caregiver-messages"><p role="status">{t.loading}</p><Skeleton variant="list" rows={3} decorative /></section>;
  }

  if (thread) {
    return (
      <section className="caregiver-messages" aria-labelledby="caregiver-thread-title">
        <button type="button" className="adaptive-secondary-action" onClick={() => setOpenId(null)}>← {t.back}</button>
        <h2 id="caregiver-thread-title" tabIndex={-1}>{thread.context.lessonTitle}</h2>
        <p className="explore-note">{t.step} {thread.context.step} {t.of} {thread.context.stepCount}: {thread.context.question}</p>
        <div className="adaptive-conversation" role="log" aria-live="polite">
          {thread.messages.map(message => (
            <div key={message.id} className={`adaptive-bubble ${message.from === "parent" ? "adaptive-bubble-user" : "adaptive-bubble-assistant caregiver-bubble"}`}>
              <span className="adaptive-speaker">{message.from === "parent" ? t.you : t.caregiver}</span>
              <p>{message.body}</p>
            </div>
          ))}
        </div>
        {thread.messages.at(-1)?.from === "parent" && <p className="explore-note">{t.waiting}</p>}
        <form onSubmit={event => { event.preventDefault(); void reply(); }}>
          <label htmlFor="caregiver-reply">{t.reply}</label>
          <textarea id="caregiver-reply" rows={3} maxLength={1000} value={text} disabled={sending} aria-describedby="caregiver-reply-privacy" onChange={event => setText(event.target.value)} />
          <p className="adaptive-privacy" id="caregiver-reply-privacy">{language === "my" ? "စကားဝှက်၊ PIN သို့မဟုတ် တစ်ကြိမ်သုံးကုဒ်များ မပို့ပါနှင့်။" : "Do not send passwords, PINs or one-time codes."}</p>
          {failed && <p role="alert">{t.failed}</p>}
          <button type="submit" className="explore-primary" disabled={sending || !text.trim()}>{sending ? t.sending : t.send}</button>
        </form>
      </section>
    );
  }

  return (
    <section className="caregiver-messages" aria-labelledby="caregiver-messages-title">
      <h2 id="caregiver-messages-title" tabIndex={-1}>{t.title}</h2>
      <PushToggle scope="/companion/" script="/companion/sw.js" text={PARENT_PUSH_TEXT[language]} language={language} />
      {error && <p role="alert">{t.error}</p>}
      {threads.length === 0 ? <p>{t.empty}</p> : (
        <ul className="caregiver-thread-list">
          {threads.map(item => (
            <li key={item.id}>
              <button type="button" onClick={() => void openThread(item)}>
                <strong>{item.context.lessonTitle}</strong>
                <span>{t.step} {item.context.step}: {item.context.question}</span>
                <span>
                  {item.unread && <span className="caregiver-unread">{t.newReply} · </span>}
                  {item.status === "resolved" && <span>{t.resolved} · </span>}
                  {new Date(item.lastMessageAt).toLocaleString(language === "my" ? "my-MM" : undefined, { dateStyle: "medium", timeStyle: "short" })}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
