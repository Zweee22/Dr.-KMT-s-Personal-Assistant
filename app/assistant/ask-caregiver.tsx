"use client";

import { useRef, useState } from "react";
import { BottomSheet } from "@astryxdesign/core/BottomSheet";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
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
  /** Kept for the lesson screen that still passes its old button class; the Astryx button ignores it. */
  className?: string;
};

export default function AskCaregiver({ language, envelope, checkpointId, answer, lessonTitle, step, stepCount, question, onOpen }: AskCaregiverProps) {
  const t = COPY[language];
  const requestId = useRef<string | null>(null);
  const [text, setText] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  function open() {
    onOpen?.();
    setStatus("idle");
    setError("");
    requestId.current ??= crypto.randomUUID();
    setIsOpen(true);
  }
  function close() {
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
      <Button size="lg" label={t.open} onClick={open} />
      <BottomSheet isOpen={isOpen} onOpenChange={next => { if (!next) close(); }} purpose="form" label={t.title} padding={5}>
        {status === "sent" ? (
          <VStack gap={4}>
            <Heading level={3}>{t.sentTitle}</Heading>
            <Text role="status">{t.sent}</Text>
            <Text color="secondary">{t.emergency}</Text>
            <PushToggle scope="/companion/" script="/companion/sw.js" text={PARENT_PUSH_TEXT[language]} language={language} />
            <Button variant="primary" size="lg" width="100%" label={t.close} onClick={close} />
          </VStack>
        ) : (
          <form noValidate onSubmit={event => { event.preventDefault(); void send(); }}>
            <VStack gap={4}>
              <Heading level={3}>{t.title}</Heading>
              <VStack gap={1}>
                <Text color="secondary">{t.shared}</Text>
                <List listStyle="disc" density="compact">
                  <ListItem label={<Text weight="bold">{lessonTitle}</Text>} />
                  <ListItem label={<Text>{t.step} {step} {t.of} {stepCount}: {question}</Text>} />
                  {answer && <ListItem label={<Text>{t.answered}: {answer === "yes" ? t.yes : t.no}</Text>} />}
                </List>
              </VStack>
              <TextArea label={t.label} rows={4} maxLength={1000} placeholder={t.placeholder} description={t.privacy} value={text} isDisabled={status === "sending"} hasAutoFocus onChange={setText} />
              {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
              <VStack gap={2}>
                <Button type="submit" variant="primary" size="lg" width="100%" isLoading={status === "sending"} isDisabled={!text.trim()} label={t.send} />
                <Button size="lg" width="100%" label={t.cancel} onClick={close} />
              </VStack>
              <Text type="supporting" color="secondary">{t.emergency}</Text>
            </VStack>
          </form>
        )}
      </BottomSheet>
    </>
  );
}
