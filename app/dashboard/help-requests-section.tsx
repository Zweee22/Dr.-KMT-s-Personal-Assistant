"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
  return (
    <button type="button" data-help-badge onClick={() => first && onOpen(first)}
      className="cc-btn cc-btn-accent">
      Help requests ({state.unread})
    </button>
  );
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
    return <section className="mt-5 cc-card">{error ? <p role="alert" className="cc-alert cc-alert-danger">{error}</p> : <p role="status">Loading help requests…</p>}</section>;
  }

  if (thread) {
    const c = thread.context;
    return (
      <section className="mt-5 cc-card" aria-labelledby="help-thread-title">
        <button type="button" className="cc-link cc-link-target" onClick={() => setOpenId(null)}>← All help requests</button>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <h3 id="help-thread-title" className="cc-subtitle">{c.lessonTitle}</h3>
          <span className="cc-pill" data-tone={thread.status === "open" ? "warn" : "ok"}>
            {thread.status === "open" ? "Open" : "Resolved"}
          </span>
        </div>
        <div className="mt-3 cc-panel text-sm" data-help-context>
          <p className="font-semibold">Where {personName} was</p>
          <p className="mt-1">Step {c.step} of {c.stepCount}: {c.question}</p>
          {c.answer && <p className="mt-1">They answered: <strong>{c.answer === "yes" ? "Yes" : "No"}</strong></p>}
          {c.shownInstruction && <p className="mt-1 text-muted">Instruction shown: “{c.shownInstruction}”</p>}
          {c.device !== "unknown" && <p className="mt-1 text-muted">Device: {c.device === "iphone" ? "iPhone" : "Android"}</p>}
        </div>
        <ol className="mt-4 flex flex-col gap-3" aria-label="Conversation">
          {thread.messages.map(message => (
            <li key={message.id} className={`max-w-[85%] rounded-2xl border p-3 ${message.from === "parent" ? "self-start border-line bg-surface-2" : "self-end border-primary-soft bg-primary-soft"}`}>
              <p className="text-sm font-semibold text-muted">{message.from === "parent" ? personName : "You"} · {when(message.createdAt)}</p>
              <p className="mt-1 whitespace-pre-wrap">{message.body}</p>
            </li>
          ))}
        </ol>
        <form className="mt-4 flex flex-col gap-2" onSubmit={event => { event.preventDefault(); void reply(); }}>
          <label htmlFor="help-reply" className="text-sm font-medium">Your reply</label>
          <textarea id="help-reply" rows={3} maxLength={1000} value={text} disabled={busy} onChange={event => setText(event.target.value)}
            className="cc-field" placeholder="Short, simple steps work best." />
          {error && <p role="alert" className="cc-alert cc-alert-danger">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy || !text.trim()} className="cc-btn cc-btn-primary">{busy ? "Sending…" : "Send reply"}</button>
            {thread.status === "open"
              ? <button type="button" disabled={busy} onClick={() => void setStatus("resolved")} className="cc-btn">Mark resolved</button>
              : <button type="button" disabled={busy} onClick={() => void setStatus("open")} className="cc-btn">Reopen</button>}
          </div>
        </form>
      </section>
    );
  }

  const ordered = [...threads].sort((a, b) => Number(b.unread) - Number(a.unread) || Number(a.status === "resolved") - Number(b.status === "resolved"));
  return (
    <section className="mt-5 cc-card" aria-labelledby="help-list-title">
      <h3 id="help-list-title" className="cc-subtitle">Help requests from {personName}</h3>
      <p className="mt-1 cc-help">Sent from a lesson step. {personName} sees your replies in “Messages from my caregiver”.</p>
      <PushToggle scope="/dashboard/" script="/dashboard/sw.js" text={CAREGIVER_PUSH_TEXT} className="mt-3 text-sm" />
      {error && <p role="alert" className="mt-2 cc-alert cc-alert-danger">{error}</p>}
      {ordered.length === 0 ? <p className="mt-4 text-muted">No help requests yet.</p> : (
        <ul className="mt-4 flex flex-col gap-2">
          {ordered.map(item => (
            <li key={item.id}>
              <button type="button" onClick={() => void open(item)} className={`cc-pressable w-full rounded-control border p-3 text-left ${item.unread ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-field"}`}>
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <strong>{item.context.lessonTitle}</strong>
                  <span className="text-sm text-muted">{item.unread ? "New · " : ""}{item.status === "resolved" ? "Resolved · " : ""}{when(item.lastMessageAt)}</span>
                </span>
                <span className="mt-1 block text-sm text-muted">Step {item.context.step}: {item.context.question}</span>
                <span className="mt-1 block truncate cc-help">“{item.messages.at(-1)?.body ?? ""}”</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
