"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Notice, TextAreaField } from "@/app/ui/portal/kit";
import { ArrowLeft, ChevronRight, MessageGlyph, TogetherArt } from "@/app/ui/portal/line-art";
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
  return <button type="button" className="pt-btn is-soft" onClick={() => first && onOpen(first)}>
    <MessageGlyph />Help requests<span className="pt-count" aria-label={`${state.unread} unread`}>{state.unread}</span>
  </button>;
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
    return error ? <Notice tone="error" title={error} /> : <p className="pt-meta" role="status">Loading help requests…</p>;
  }

  if (thread) {
    const c = thread.context;
    return (
      <section className="pt-panel pt-stack" aria-labelledby="thread-title">
        <button type="button" className="pt-back" onClick={() => setOpenId(null)}><ArrowLeft />All help requests</button>
        <div className="pt-between">
          <h2 className="pt-h2" id="thread-title">{c.lessonTitle}</h2>
          <span className={`pt-tag${thread.status === "open" ? " is-warn" : ""}`}>{thread.status === "open" ? "Open" : "Resolved"}</span>
        </div>
        <div className="pt-panel is-tint pt-stack is-tight">
          <p className="pt-label">Where {personName} was</p>
          <p className="pt-text">Step {c.step} of {c.stepCount}: {c.question}</p>
          {c.answer && <p className="pt-text">They answered: <strong>{c.answer === "yes" ? "Yes" : "No"}</strong></p>}
          {c.shownInstruction && <p className="pt-meta">Instruction shown: “{c.shownInstruction}”</p>}
          {c.device !== "unknown" && <p className="pt-meta">Device: {c.device === "iphone" ? "iPhone" : "Android"}</p>}
        </div>
        <ol className="pt-chat" aria-label="Conversation">
          {thread.messages.map(message => (
            <li key={message.id} className={message.from === "parent" ? "is-them" : "is-me"}>
              <p className="pt-meta">{message.from === "parent" ? personName : "You"} · {when(message.createdAt)}</p>
              <p className="pt-bubble">{message.body}</p>
            </li>
          ))}
        </ol>
        <form noValidate className="pt-form" onSubmit={event => { event.preventDefault(); void reply(); }}>
          <TextAreaField id="help-reply" label="Your reply" rows={3} maxLength={1000} hint="Short, simple steps work best." value={text} disabled={busy} onChange={setText} />
          {error && <Notice tone="error" title={error} />}
          <div className="pt-row">
            <button type="submit" className="pt-btn is-primary" disabled={busy || !text.trim()}>{busy ? "Sending…" : "Send reply"}</button>
            {thread.status === "open"
              ? <button type="button" className="pt-btn is-ghost" disabled={busy} onClick={() => void setStatus("resolved")}>Mark resolved</button>
              : <button type="button" className="pt-btn is-ghost" disabled={busy} onClick={() => void setStatus("open")}>Reopen</button>}
          </div>
        </form>
      </section>
    );
  }

  const ordered = [...threads].sort((a, b) => Number(b.unread) - Number(a.unread) || Number(a.status === "resolved") - Number(b.status === "resolved"));
  return (
    <section className="pt-stack" aria-labelledby="help-title">
      <div className="pt-panel pt-stack">
        <div className="pt-stack is-tight">
          <h2 className="pt-h2" id="help-title">Help requests from {personName}</h2>
          <p className="pt-text">Sent from a lesson step. {personName} sees your replies in “Messages from my caregiver”.</p>
        </div>
        <PushToggle scope="/dashboard/" script="/dashboard/sw.js" text={CAREGIVER_PUSH_TEXT} />
        {error && <Notice tone="error" title={error} />}
      </div>
      {ordered.length === 0 ? <div className="pt-empty"><TogetherArt /><h3 className="pt-h3">No help requests yet</h3>
        <p className="pt-meta">When {personName} asks for help during a lesson, it appears here.</p></div> : (
        <ul className="pt-list">
          {ordered.map(item => (
            <li key={item.id}><button type="button" className="pt-list-item is-thread" onClick={() => void open(item)}>
              <span className="pt-avatar is-large"><MessageGlyph /></span>
              <span className="pt-stack is-tight">
                <span className="pt-h3">{item.context.lessonTitle}</span>
                <span className="pt-meta">Step {item.context.step}: {item.context.question} — “{item.messages.at(-1)?.body ?? ""}”</span>
                <span className="pt-row is-tight">
                  {item.unread && <span className="pt-tag is-warn">New</span>}
                  {item.status === "resolved" && <span className="pt-tag is-muted">Resolved</span>}
                  <span className="pt-meta">{when(item.lastMessageAt)}</span>
                </span>
              </span>
              <ChevronRight className="pt-chevron" />
            </button></li>
          ))}
        </ul>
      )}
    </section>
  );
}
