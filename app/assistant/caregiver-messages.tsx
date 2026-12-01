"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, MailGlyph } from "@/app/ui/portal/line-art";
import PushToggle from "@/app/push-toggle";
import CompanionBack from "./companion-back";
import { IconTile, Tile } from "./learner-home";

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
      <section className="pt-update" role="status" data-caregiver-messages-banner>
        <IconTile icon={MailGlyph} tone="teal" />
        <div className="pt-stack is-tight">
          <p className="pt-label">{t.update}</p>
          <p className="pt-tile-title">{unread === 1 ? t.banner : `${unread} ${t.bannerMany}`}</p>
        </div>
        <button type="button" className="pt-btn is-primary" onClick={onOpen}>{t.open}<ArrowRight /></button>
      </section>
    );
  }
  return <Tile icon={MailGlyph} label={t.tile} description={t.tileDetail} onClick={onOpen} isWide badge={unread > 0 ? `${unread} ${t.newReplies}` : undefined}
    accessibleLabel={unread > 0 ? `${t.tile} · ${unread} ${t.newReplies}` : t.tile} data-caregiver-messages-tile />;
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
      ? <div className="pt-stack"><p className="pt-notice is-error" role="alert">{t.error}</p>
          <div className="pt-row"><button type="button" className="pt-btn is-primary" onClick={() => void load()}>{t.retry}</button></div></div>
      : <div className="pt-stack" aria-busy="true"><p className="pt-meta" role="status">{t.loading}</p><div className="pt-skel is-row" /></div>;
  }

  const when = (value: string) => new Date(value).toLocaleString(language === "my" ? "my-MM" : undefined, { dateStyle: "medium", timeStyle: "short" });
  // Two panes on laptops (list | message); on tablets and phones one at a time, and the open message gets the
  // shell's back arrow. CSS (1024px) decides which pane shows.
  const list = (
    <section aria-labelledby="caregiver-messages-title" className={`pt-inbox-list${thread ? " is-narrow-hidden" : ""}`}>
      <h2 className="pt-h1" id="caregiver-messages-title" tabIndex={-1}>{t.title}</h2>
      <PushToggle scope="/companion/" script="/companion/sw.js" text={PARENT_PUSH_TEXT[language]} language={language} />
      {error && <p className="pt-notice is-error" role="alert">{t.error}</p>}
      {threads.length === 0 ? <p className="pt-empty-line">{t.empty}</p> : (
        <ul className="pt-list">
          {threads.map(item => (
            <li key={item.id} aria-current={item.id === openId ? "true" : undefined}>
              <button type="button" className={`pt-letter${item.unread ? " is-unread" : ""}`} onClick={() => void openThread(item)}>
                <span className="pt-tile-title">{item.context.lessonTitle}</span>
                <span className="pt-meta">{t.step} {item.context.step}: {item.context.question}</span>
                <span className="pt-row is-tight">
                  {item.unread && <span className="pt-tag is-warn">{t.newReply}</span>}
                  {item.status === "resolved" && <span className="pt-tag">{t.resolved}</span>}
                  <span className="pt-meta">{when(item.lastMessageAt)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
  const detail = thread ? (
    <section aria-labelledby="caregiver-thread-title" className="pt-inbox-detail">
      <CompanionBack mobileOnly title={thread.context.lessonTitle} label={t.back} onClick={() => setOpenId(null)} />
      <div className="pt-stack is-tight">
        <h2 className="pt-h2" id="caregiver-thread-title" tabIndex={-1}>{thread.context.lessonTitle}</h2>
        <p className="pt-meta">{t.step} {thread.context.step} {t.of} {thread.context.stepCount}: {thread.context.question}</p>
      </div>
      <ol className="pt-chat is-learner-chat" aria-live="polite">
        {thread.messages.map(message => (
          <li key={message.id} className={message.from === "parent" ? "is-me" : "is-them"}>
            <p className="pt-meta">{message.from === "parent" ? t.you : t.caregiver}</p>
            <p className="pt-bubble">{message.body}</p>
          </li>
        ))}
      </ol>
      {thread.messages.at(-1)?.from === "parent" && <p className="pt-meta">{t.waiting}</p>}
      <form noValidate className="pt-form" onSubmit={event => { event.preventDefault(); void reply(); }}>
        <div className="pt-field">
          <label className="pt-label" htmlFor="caregiver-reply">{t.reply}</label>
          <textarea id="caregiver-reply" className="pt-textarea" rows={3} maxLength={1000} value={text} disabled={sending}
            aria-describedby="caregiver-reply-hint" onChange={event => setText(event.target.value)} />
          <p className="pt-hint" id="caregiver-reply-hint">{language === "my" ? "စကားဝှက်၊ PIN သို့မဟုတ် တစ်ကြိမ်သုံးကုဒ်များ မပို့ပါနှင့်။" : "Do not send passwords, PINs or one-time codes."}</p>
        </div>
        {failed && <p className="pt-notice is-error" role="alert">{t.failed}</p>}
        <button type="submit" className="pt-btn is-primary is-block" disabled={sending || !text.trim()}>{sending ? t.sending : t.send}</button>
      </form>
    </section>
  ) : <section className="pt-inbox-placeholder" data-inbox-placeholder><p className="pt-meta">{t.choose}</p></section>;
  return <div className="pt-inbox">{list}{detail}</div>;
}
