"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { SaveEnvelope } from "@/lib/explore-saved";
import PushToggle from "@/app/push-toggle";
import { PARENT_PUSH_TEXT } from "./caregiver-messages";

/** Burmese strings are a first draft for review (Stage 2 M3). */
const COPY = {
  en: {
    open: "Ask my caregiver",
    title: "Ask your caregiver for help",
    shared: "Your caregiver will see:",
    step: "Step",
    of: "of",
    answered: "You answered",
    yes: "Yes",
    no: "No",
    label: "Your message",
    placeholder: "For example: I can't find this button.",
    privacy: "Do not send passwords, PINs or one-time codes.",
    send: "Send to my caregiver",
    sending: "Sending…",
    cancel: "Cancel",
    sentTitle: "Sent",
    sent: "Your caregiver will reply when they can. You can see the reply in “Messages from my caregiver”.",
    emergency: "This is not for emergencies. If you need urgent help, call your local emergency number.",
    close: "Back to the lesson",
    error: "Could not send. Please check your connection and try again.",
  },
  my: {
    open: "စောင့်ရှောက်သူကို မေးမယ်",
    title: "စောင့်ရှောက်သူထံ အကူအညီတောင်းရန်",
    shared: "စောင့်ရှောက်သူ မြင်ရမည့်အရာ -",
    step: "အဆင့်",
    of: "/",
    answered: "သင်၏အဖြေ",
    yes: "ဟုတ်ပါသည်",
    no: "မဟုတ်ပါ",
    label: "သင့်စာ",
    placeholder: "ဥပမာ - ဒီခလုတ်ကို ရှာမတွေ့ပါ။",
    privacy: "စကားဝှက်၊ PIN သို့မဟုတ် တစ်ကြိမ်သုံးကုဒ်များ မပို့ပါနှင့်။",
    send: "စောင့်ရှောက်သူထံ ပို့မယ်",
    sending: "ပို့နေသည်…",
    cancel: "မလုပ်တော့ပါ",
    sentTitle: "ပို့ပြီးပါပြီ",
    sent: "စောင့်ရှောက်သူက အဆင်ပြေသည့်အချိန် ပြန်ဖြေပါမည်။ အဖြေကို “စောင့်ရှောက်သူ၏ စာများ” တွင် ကြည့်နိုင်ပါသည်။",
    emergency: "ဤနေရာသည် အရေးပေါ်အတွက် မဟုတ်ပါ။ အရေးပေါ်အကူအညီလိုလျှင် အရေးပေါ်ဖုန်းနံပါတ်ကို ခေါ်ပါ။",
    close: "သင်ခန်းစာသို့ ပြန်ရန်",
    error: "မပို့နိုင်ပါ။ အင်တာနက်ကို စစ်ပြီး ထပ်ကြိုးစားပါ။",
  },
} as const;

export type AskCaregiverProps = {
  language: "en" | "my";
  envelope?: SaveEnvelope;
  checkpointId: string;
  answer: "yes" | "no" | null;
  lessonTitle: string;
  step: number;
  stepCount: number;
  question: string;
  /** Called before the sheet opens (e.g. to close the explanation dialog). */
  onOpen?: () => void;
  className?: string;
};

export default function AskCaregiver({ language, envelope, checkpointId, answer, lessonTitle, step, stepCount, question, onOpen, className }: AskCaregiverProps) {
  const t = COPY[language];
  const dialog = useRef<HTMLDialogElement>(null);
  const requestId = useRef<string | null>(null);
  const [text, setText] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  // The sheet is rendered (portal) into the lesson section, where the learner button styles apply,
  // so it stays visible even when the button sits inside a dialog that closes at the same moment.
  useEffect(() => {
    if (isOpen && dialog.current && !dialog.current.open) {
      dialog.current.showModal();
      dialog.current.querySelector<HTMLTextAreaElement>("#ask-caregiver-text")?.focus();
    }
  }, [isOpen]);

  function open() {
    onOpen?.();
    setStatus("idle");
    setError("");
    requestId.current ??= crypto.randomUUID();
    setIsOpen(true);
  }
  function close() {
    dialog.current?.close();
    setIsOpen(false);
    if (status === "sent") {
      setText("");
      setStatus("idle");
    }
  }
  async function send() {
    if (status === "sending" || !text.trim()) return;
    setStatus("sending");
    setError("");
    try {
      const response = await fetch("/api/companion/help", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ envelope, checkpoint: checkpointId, answer, message: text.trim(), requestId: requestId.current }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setStatus("error");
        setError(typeof body.error === "string" ? body.error : t.error);
        return;
      }
      requestId.current = null; // the next request is a new one
      setStatus("sent");
    } catch {
      // Keep the same requestId so a retry cannot create a duplicate message.
      setStatus("error");
      setError(t.error);
    }
  }

  return (
    <>
      <button type="button" className={className ?? "explore-secondary"} onClick={open}>{t.open}</button>
      {isOpen && createPortal(<dialog ref={dialog} className="adaptive-explanation ask-caregiver" aria-labelledby="ask-caregiver-title" onCancel={event => { event.preventDefault(); close(); }}>
        {status === "sent" ? (
          <>
            <h3 id="ask-caregiver-title">{t.sentTitle}</h3>
            <p role="status">{t.sent}</p>
            <p className="explore-safety">{t.emergency}</p>
            <PushToggle scope="/companion/" script="/companion/sw.js" text={PARENT_PUSH_TEXT[language]} language={language} />
            <div className="adaptive-popup-actions"><button type="button" className="explore-primary" autoFocus onClick={close}>{t.close}</button></div>
          </>
        ) : (
          <form onSubmit={event => { event.preventDefault(); void send(); }}>
            <h3 id="ask-caregiver-title">{t.title}</h3>
            <div className="ask-caregiver-context">
              <p>{t.shared}</p>
              <ul>
                <li><strong>{lessonTitle}</strong></li>
                <li>{t.step} {step} {t.of} {stepCount}: {question}</li>
                {answer && <li>{t.answered}: {answer === "yes" ? t.yes : t.no}</li>}
              </ul>
            </div>
            <label htmlFor="ask-caregiver-text">{t.label}</label>
            <textarea id="ask-caregiver-text" rows={4} maxLength={1000} placeholder={t.placeholder} value={text} aria-describedby="ask-caregiver-privacy ask-caregiver-emergency"
              disabled={status === "sending"} onChange={event => setText(event.target.value)} />
            <p className="adaptive-privacy" id="ask-caregiver-privacy">{t.privacy}</p>
            {error && <p role="alert">{error}</p>}
            {/* Pinned to the bottom of the sheet so Send is always visible on small phones. */}
            <div className="adaptive-popup-actions ask-caregiver-actions">
              <button type="submit" className="explore-primary" disabled={status === "sending" || !text.trim()}>{status === "sending" ? t.sending : t.send}</button>
              <button type="button" className="explore-secondary" onClick={close}>{t.cancel}</button>
            </div>
            <p className="explore-safety" id="ask-caregiver-emergency">{t.emergency}</p>
          </form>
        )}
      </dialog>, document.querySelector('[data-parent-chat="true"] .explore-guide') ?? document.querySelector('[data-parent-chat="true"]') ?? document.body)}
    </>
  );
}
