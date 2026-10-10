"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { restorePrependedScroll } from "@/lib/companion-history-scroll";
import Link from "next/link";
import CompanionLogo from "@/app/companion-logo";
import { prepareCompanionChatImage } from "@/lib/companion-image-client";
import { IMAGE_PAYLOAD_BYTES } from "@/lib/companion-image-limits";
import "./parent-chat.css";
import VoiceInput from "./voice-input";
import CompanionLogout from "./companion-logout";

type ChatMessage = {
  id?: string;
  hasReferencePhoto?: boolean;
  photoUnavailable?: boolean;
  sender: "user" | "assistant";
  text: string;
  image?: File | null;
  referencePhoto?: { dataUrl: string; name: string };
};

type AssistantClientProps = { profileName: string } & (
  | { mode: "caregiver"; profileId: string }
  | { mode: "end-user"; profileId?: never }
);

async function loadHistoryPhotos(history: ChatMessage[], signal: AbortSignal, suffix: string, update: (fn: (messages: ChatMessage[]) => ChatMessage[]) => void) {
  for (const item of history) {
    if (signal.aborted) break;
    if (!item.id || !item.hasReferencePhoto || item.sender !== "assistant") continue;
    try {
      const response = await fetch(`/api/chat/messages/${encodeURIComponent(item.id)}/reference-photo${suffix}`, { signal, cache: "no-store" });
      if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) throw new Error("Unavailable photo");
      const photo = await response.json();
      if (!signal.aborted) update(current => current.map(message => message.id === item.id ? { ...message, referencePhoto: photo.referencePhoto, photoUnavailable: !photo.referencePhoto } : message));
    } catch {
      if (!signal.aborted) update(current => current.map(message => message.id === item.id ? { ...message, photoUnavailable: true } : message));
    }
  }
}

export default function AssistantClient({ profileId, profileName, mode }: AssistantClientProps) {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [image, setImage] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoadingEarlier, setIsLoadingEarlier] = useState(false);
  const latestButton = useRef<HTMLButtonElement>(null);
  const conversation = useRef<HTMLDivElement>(null);
  const prepend = useRef<{ height: number; top: number } | null>(null);
  const earlierRequest = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const conversationEnd = useRef<HTMLDivElement>(null);
  const initiallyPositioned = useRef(false);
  const adjustInitialPhotos = useRef(true);
  const sending = useRef(false);
  const chatLayout = useRef<HTMLElement>(null);

  useEffect(() => {
    const stopAdjusting = () => { adjustInitialPhotos.current = false; };
    const stopOnKey = (event: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) stopAdjusting();
    };
    window.addEventListener("wheel", stopAdjusting, { passive: true });
    window.addEventListener("touchstart", stopAdjusting, { passive: true });
    window.addEventListener("pointerdown", stopAdjusting, { passive: true });
    window.addEventListener("keydown", stopOnKey);
    return () => {
      window.removeEventListener("wheel", stopAdjusting);
      window.removeEventListener("touchstart", stopAdjusting);
      window.removeEventListener("pointerdown", stopAdjusting);
      window.removeEventListener("keydown", stopOnKey);
    };
  }, []);

  useLayoutEffect(() => {
    if (mode === "end-user" && prepend.current && conversation.current) {
      restorePrependedScroll(conversation.current, prepend.current);
      prepend.current = null;
      return;
    }
    if (isLoadingHistory || initiallyPositioned.current) return;
    initiallyPositioned.current = true;
    if (mode === "end-user") {
      if (conversation.current) conversation.current.scrollTop = conversation.current.scrollHeight;
      conversation.current?.setAttribute("data-history-ready", "true");
    } else if (messages.length && adjustInitialPhotos.current) conversationEnd.current?.scrollIntoView({ block: "end", behavior: "instant" });
  }, [isLoadingHistory, messages, mode]);

  useEffect(() => {
    const controller = new AbortController();
    initiallyPositioned.current = false;
    adjustInitialPhotos.current = true;

    const loadHistory = async () => {
      setIsLoadingHistory(true);
      setNextCursor(null);
      setError("");
      try {
        const response = await fetch(
          mode === "caregiver" ? `/api/chat?profileId=${encodeURIComponent(profileId)}` : "/api/chat",
          { signal: controller.signal, cache: "no-store" }
        );
        if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) {
          throw new Error("Could not load conversation. Please try again.");
        }
        const data = await response.json();
        const history: ChatMessage[] = data.messages || [];
        setMessages(history);
        setIsLoadingHistory(false);
        setNextCursor(data.nextCursor ?? null);
        void loadHistoryPhotos(history, controller.signal, mode === "caregiver" ? `?profileId=${encodeURIComponent(profileId)}` : "", setMessages);
      } catch {
        if (!controller.signal.aborted) {
          setError("Could not load conversation. Please try again.");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoadingHistory(false);
      }
    };

    void loadHistory();
    return () => { controller.abort(); earlierRequest.current?.abort(); };
  }, [profileId, mode]);

  const loadEarlier = async () => {
    if (mode !== "end-user" || !nextCursor || earlierRequest.current) return;
    const controller = new AbortController();
    earlierRequest.current = controller;
    setIsLoadingEarlier(true);
    setError("");
    try {
      const response = await fetch(`/api/chat?before=${encodeURIComponent(nextCursor)}`, { signal: controller.signal, cache: "no-store" });
      if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) throw new Error("Unavailable history");
      const data = await response.json();
      if (controller.signal.aborted) return;
      const older: ChatMessage[] = data.messages;
      if (!Array.isArray(older)) throw new Error("Invalid history");
      if (conversation.current) prepend.current = { height: conversation.current.scrollHeight, top: conversation.current.scrollTop };
      setMessages(current => [...older.filter(item => !current.some(message => message.id === item.id)), ...current]);
      setNextCursor(data.nextCursor ?? null);
      // Keep the request guard until photos settle; fixed slots prevent movement.
      await loadHistoryPhotos(older, controller.signal, "", setMessages);
    } catch {
      if (!controller.signal.aborted) setError("Could not load earlier messages. Please try again.");
    } finally {
      earlierRequest.current = null;
      if (!controller.signal.aborted) setIsLoadingEarlier(false);
    }
  };

  // Observe geometry, not just message count: photos and the iPhone keyboard
  // can change the distance from the bottom without adding a message.
  useEffect(() => {
    if (mode !== "end-user" || !conversation.current) return;
    const viewport = conversation.current;
    const update = () => {
      if (latestButton.current) latestButton.current.hidden = isLoadingHistory
        || viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop <= 200;
    };
    viewport.addEventListener?.("scroll", update, { passive: true });
    viewport.addEventListener?.("load", update, true);
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(viewport);
    viewport.querySelectorAll?.("[data-history-content] > div").forEach(node => observer?.observe(node));
    update();
    return () => {
      viewport.removeEventListener?.("scroll", update);
      viewport.removeEventListener?.("load", update, true);
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
      observer?.disconnect();
    };
  }, [mode, messages, isLoadingHistory, isLoadingEarlier, image]);

  // iOS Safari may resize the visual viewport rather than the layout viewport
  // when its keyboard opens. Do not override pinch-zoom or conversation scroll.
  useEffect(() => {
    if (mode !== "end-user" || !window.visualViewport) return;
    const viewport = window.visualViewport;
    const resize = () => {
      if (viewport.scale !== 1) return;
      chatLayout.current?.style.setProperty("--chat-height", `${viewport.height}px`);
      chatLayout.current?.style.setProperty("--chat-top", `${viewport.offsetTop}px`);
    };
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
    };
  }, [mode]);

  const sendMessage = async () => {
    if ((message.trim() === "" && !image) || isLoading || sending.current) return;
    sending.current = true;

    const userMessage = message.trim();
    const selectedImage = image;
    setMessage("");
    setError("");
    setIsLoading(true);

    const formData = new FormData();
    if (mode === "caregiver") formData.append("profileId", profileId);
    formData.append("message", userMessage);
    let preparing = true;
    let dailyLimitReached = false;
    try {
      if (userMessage.length > 100_000) throw new Error("Message too large.");
      if (selectedImage) formData.append("image", await prepareCompanionChatImage(selectedImage));
      if ((await new Response(formData).blob()).size > IMAGE_PAYLOAD_BYTES - 1024) throw new Error("Request too large.");
      preparing = false;
      const response = await fetch("/api/chat", { method: "POST", body: formData });
      if (response.status === 429 && response.headers.get("content-type")?.includes("application/json")) {
        const failure = await response.json();
        dailyLimitReached = failure.code === "daily_ai_limit";
      }
      if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) {
        throw new Error("Could not send your message. Please try again.");
      }
      const data = await response.json();

      setMessages((current) => [
        ...current,
        { sender: "user", text: userMessage, image: selectedImage },
        {
          sender: "assistant",
          text: data.reply,
          ...(data.referencePhoto ? { referencePhoto: data.referencePhoto } : {}),
        },
      ]);
      setImage(null);
    } catch {
      setMessage(userMessage);
      setError(dailyLimitReached
        ? "Care Companion has reached today’s message limit. Please come back tomorrow."
        : preparing
        ? "Could not prepare your message. Use a JPEG, PNG or WebP image up to 5 MB and try a shorter message."
        : "Could not send your message. Please try again.");
    } finally {
      sending.current = false;
      setIsLoading(false);
    }
  };

  return (
    <main ref={chatLayout} data-parent-chat={mode === "end-user" ? "true" : undefined} className="flex min-h-screen flex-col bg-white p-8 text-gray-900">
      {mode === "caregiver" && <Link href="/dashboard" className="mb-4 text-sm text-gray-600">← Caregiver dashboard</Link>}
      {mode === "end-user" && (
        <header className="sticky top-0 z-10 -mx-8 -mt-8 mb-6 flex items-center justify-between border-b bg-white px-8 py-2">
          <div className="flex min-w-0 items-center gap-3">
            <CompanionLogo className="h-12 w-12 shrink-0" />
            <div className="min-w-0"><h1 className="text-xl font-semibold text-gray-900">Care Companion</h1><p className="text-base text-gray-600">Here for you, {profileName}</p></div>
          </div>
          <CompanionLogout />
        </header>
      )}
      {mode === "caregiver" && <><h1 className="text-3xl font-bold">Hello, {profileName}</h1><p className="mt-2 text-gray-600">How can I help you today?</p></>}

      <div ref={conversation} data-conversation data-history-ready={mode === "end-user" && isLoadingHistory ? "false" : undefined} aria-busy={isLoadingHistory} className="mt-8 flex flex-col gap-4" role="log" aria-label="Conversation" aria-live="polite" aria-relevant="additions">
        {mode === "end-user" && <p role="status" data-history-loading>Loading conversation…</p>}
        <div data-history-content className="contents">
        {mode === "end-user" && <div data-history-pagination>{nextCursor && <button type="button" onClick={() => void loadEarlier()} disabled={isLoadingEarlier}>{isLoadingEarlier ? "Loading earlier messages…" : "View earlier messages"}</button>}</div>}
        <div className="max-w-xl rounded-2xl bg-gray-100 p-4 text-gray-900">
          <p>Welcome back. I&apos;m ready whenever you need help.</p>
        </div>

        {mode === "caregiver" && isLoadingHistory && <p role="status">Loading conversation…</p>}
        {messages.map((msg, index) => (
          <div
            key={`${index}-${msg.sender}`}
            className={msg.sender === "user"
              ? "ml-auto max-w-xl rounded-2xl bg-blue-600 p-4 text-white"
              : "mr-auto max-w-xl rounded-2xl bg-gray-200 p-4 text-gray-900"}
          >
            {msg.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={URL.createObjectURL(msg.image)} alt="Uploaded" className="mb-2 max-w-xs rounded-2xl" />
            )}
            {mode === "end-user" && msg.hasReferencePhoto && !msg.referencePhoto && <div data-historical-photo><p>Saved reference photo</p><div role="status">{msg.photoUnavailable ? "Photo unavailable" : "Loading photo…"}</div></div>}
            {msg.referencePhoto && (
              <div data-historical-photo={mode === "end-user" && msg.hasReferencePhoto ? true : undefined} className="mb-3">
                <p className={mode === "end-user" ? "mb-2 text-base font-medium text-gray-600" : "mb-1 text-xs font-medium text-gray-600"}>Reference photo: {msg.referencePhoto.name}</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={msg.referencePhoto.dataUrl}
                  onLoad={() => {
                    if (mode === "caregiver" && msg.id && initiallyPositioned.current && adjustInitialPhotos.current) {
                      conversationEnd.current?.scrollIntoView({ block: "end", behavior: "instant" });
                    }
                  }}
                  alt={`Reference photo: ${msg.referencePhoto.name}`}
                  className="mb-2 max-h-80 max-w-full rounded-xl object-contain"
                />
              </div>
            )}
            {msg.text}
          </div>
        ))}

        {isLoading && <div role="status" className="mr-auto max-w-xl rounded-2xl bg-gray-200 p-4 text-gray-900">Thinking...</div>}
        <div ref={conversationEnd} aria-hidden="true" />
        </div>
      </div>

      {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}

      {mode === "end-user" && <div data-latest-control>
        <button ref={latestButton} type="button" hidden aria-label="Go to latest messages" onClick={() => {
          const viewport = conversation.current;
          if (!viewport) return;
          viewport.scrollTo({ top: viewport.scrollHeight, behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        }}>↓ Latest messages</button>
      </div>}
      <div data-composer className="mt-8 rounded-2xl border p-3">
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={URL.createObjectURL(image)} alt="Selected" className="max-w-xs rounded-2xl" />
        )}
        <div className="mt-8 flex items-center gap-3 rounded-2xl">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(event) => setImage(event.target.files?.[0] || null)}
          />
          <input
            type="text"
            placeholder="Ask me anything..."
            aria-label="Your message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void sendMessage();
            }}
            className="flex-1 text-lg outline-none placeholder:text-gray-600"
          />
          <button type="button" className="text-2xl" aria-label="Attach image" title="Choose or take a photo" onClick={() => fileInputRef.current?.click()}>{mode === "end-user" ? <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 6h4l2-3h4l2 3h4v14H4z" /><circle cx="12" cy="13" r="4" /></svg> : "📷"}</button>
          {mode === "end-user" ? <VoiceInput disabled={isLoading || isLoadingHistory} onTranscript={text => setMessage(current => current ? `${current} ${text}` : text)} /> : <button type="button" className="text-2xl" aria-label="Audio input">🎤</button>}
          <button
            type="button"
            disabled={isLoading || isLoadingHistory}
            onClick={() => void sendMessage()}
            className="rounded-xl bg-black px-5 py-2 text-white disabled:opacity-60"
          >
            Send
          </button>
        </div>
      </div>
      {mode === "end-user" && <p data-dictation-help className="text-sm text-gray-600">Tap the microphone to speak. Review your words, then tap Send.</p>}
    </main>
  );
}
