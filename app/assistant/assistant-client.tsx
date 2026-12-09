"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { restorePrependedScroll } from "@/lib/companion-history-scroll";
import Link from "next/link";
import { prepareCompanionChatImage } from "@/lib/companion-image-client";
import { OfflineBanner } from "@/app/ui/states/offline";
import { IMAGE_PAYLOAD_BYTES } from "@/lib/companion-image-limits";
import "./parent-chat.css";
import VoiceInput from "./voice-input";
import CaregiverMessages, { CaregiverMessagesTile } from "./caregiver-messages";
import { MAX_MESSAGE_CHARS } from "@/lib/chat-limits";
import type { PublicSettings } from "@/lib/app-settings-schema";

const DEFAULT_PUBLIC_SETTINGS: PublicSettings = {
  features: { webSearch: true, explore: true, cardGames: true, medications: true, voiceInput: true, caregiverHelp: false, pushNotifications: false, lessonPhotos: false },
  notice: { enabled: false, message: "", audience: "all" },
  maxMessageChars: MAX_MESSAGE_CHARS,
  voiceEnabled: false,
};
import CompanionLogout from "./companion-logout";
import Icon from "@/app/ui/icons";
import { Compass, House, Layers, Mail, MessageCircle, UserRound } from "lucide-react";
import MyInfo from "./my-info";
import CompanionShell, { type CompanionNavItem } from "./companion-shell";
import LearnerChat from "./learner-chat";
import LearningCardPreview from "./learning-card-preview";
import type { LearningCardPreview as CardPreview } from "@/lib/learning-cards";
import { clearActiveGuide, readActiveGuide } from "@/lib/explore-session";
import { setExploreStartTask } from "@/lib/explore-start";
import Explore from "./explore";
import { getExploreCopy } from "@/lib/explore-copy";
import LearnerHome from "./learner-home";
import CardLearningGame from "./card-learning-game";
import ReferenceInformation from "./reference-information";
import { getLearnerCopy } from "@/lib/learner-copy";
import type { CatalogCard } from "@/lib/learning-catalog";

type ChatMessage = {
  id?: string;
  hasReferencePhoto?: boolean;
  photoUnavailable?: boolean;
  sender: "user" | "assistant";
  text: string;
  image?: File | null;
  referencePhoto?: { dataUrl: string; name: string };
  cardPreviews?: CardPreview[];
};

type PendingSend = { id: string; text: string; image: File | null; status: "sending" | "retry" | "uncertain" | "checked" };

type AssistantClientProps = { profileName: string; profileLanguage?: string | null; learnerProgressId?: string; exploreScope?: string; publicSettings?: PublicSettings } & (
  | { mode: "caregiver"; profileId: string }
  | { mode: "end-user"; profileId?: never }
);

async function loadHistoryPhotos(history: ChatMessage[], signal: AbortSignal, suffix: string, update: (fn: (messages: ChatMessage[]) => ChatMessage[]) => void) {
  const pending = history.filter(item => item.id && item.hasReferencePhoto && item.sender === "assistant");
  const loadOne = async (item: ChatMessage) => {
    if (signal.aborted) return;
    try {
      const response = await fetch(`/api/chat/messages/${encodeURIComponent(item.id!)}/reference-photo${suffix}`, { signal, cache: "no-store" });
      if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) throw new Error("Unavailable photo");
      const photo = await response.json();
      if (!signal.aborted) update(current => current.map(message => message.id === item.id ? { ...message, referencePhoto: photo.referencePhoto, photoUnavailable: !photo.referencePhoto } : message));
    } catch {
      if (!signal.aborted) update(current => current.map(message => message.id === item.id ? { ...message, photoUnavailable: true } : message));
    }
  };
  // Three at a time instead of one after another (each photo is a separate server round trip).
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(3, pending.length) }, async () => {
    while (next < pending.length && !signal.aborted) await loadOne(pending[next++]);
  }));
}

// One object URL per selected file, reused across renders (a new URL per render leaked memory).
/** Opens a screen at its top (the page itself scrolls, so the last screen's scroll would carry over) and focuses its title: the first id that exists. */
function showTitle(...ids: string[]) {
  requestAnimationFrame(() => {
    document.scrollingElement?.scrollTo?.(0, 0);
    ids.map(id => document.getElementById(id)).find(Boolean)?.focus({ preventScroll: true });
  });
}
const objectUrls = new WeakMap<Blob, string>();
function objectUrl(file: Blob) {
  let url = objectUrls.get(file);
  if (!url) { url = URL.createObjectURL(file); objectUrls.set(file, url); }
  return url;
}

export default function AssistantClient({ profileId, profileName, profileLanguage, mode, learnerProgressId, exploreScope, publicSettings = DEFAULT_PUBLIC_SETTINGS }: AssistantClientProps) {
  const { features, notice, maxMessageChars, voiceEnabled } = publicSettings;
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [image, setImage] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoadingEarlier, setIsLoadingEarlier] = useState(false);
  const [pendingSend, setPendingSend] = useState<PendingSend | null>(null);
  // Learning Home is the default; only a scoped active guide can resume.
  const [learnerView, setLearnerView] = useState<"home" | "explore" | "cards" | "chat" | "health" | "household" | "messages" | "info">("home");
  const [draftNotice, setDraftNotice] = useState("");
  const { labels, lang } = getLearnerCopy(profileLanguage);
  const scrollSent = useRef(false);
  const conversation = useRef<HTMLDivElement>(null);
  const prepend = useRef<{ height: number; top: number } | null>(null);
  const earlierRequest = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const conversationEnd = useRef<HTMLDivElement>(null);
  const initiallyPositioned = useRef(false);
  const adjustInitialPhotos = useRef(true);
  const sending = useRef(false);
  const chatLayout = useRef<HTMLElement>(null);
  const chatRoot = useRef<HTMLDivElement>(null);
  const inputHandle = useRef<HTMLTextAreaElement>(null);
  const focusQuestion = useRef(false);
  const [returnToGame, setReturnToGame] = useState(false);
  const [returnToGuide, setReturnToGuide] = useState(false);
  const [exploreSession, setExploreSession] = useState(0);
  const exploreCopy = getExploreCopy(profileLanguage);

  /** The element that scrolls the conversation: the page itself for parents (the chat flows in it), our own list for caregivers. */
  const scrollBox = () => mode === "end-user" ? (chatRoot.current?.ownerDocument.scrollingElement as HTMLElement | null | undefined) ?? null : conversation.current;

  function openConversation(focusInput = false) {
    if (learnerView === "explore") setReturnToGuide(true);
    else if (learnerView !== "chat") setReturnToGuide(false);
    if (learnerView === "cards") setReturnToGame(true);
    else if (learnerView !== "chat") setReturnToGame(false);
    focusQuestion.current = focusInput;
    setLearnerView("chat");
  }
  function goHome() {
    clearActiveGuide(); setExploreSession(current => current + 1);
    setLearnerView("home");
    setDraftNotice("");
    showTitle("learning-home-title");
  }
  function openReference(kind: "health" | "household") {
    setLearnerView(kind);
    showTitle("reference-title");
  }
  function openExplore() {
    clearActiveGuide(); setExploreSession(current => current + 1);
    window.history?.pushState({ ...window.history.state, careCompanionView: "explore" }, "");
    setLearnerView("explore");
    showTitle("howto-title");
  }
  function openGames() {
    setLearnerView("cards");
    showTitle("explore-title");
  }
  function openInfo() {
    setLearnerView("info");
    showTitle("my-info-title");
  }
  function openMessages() {
    setLearnerView("messages");
    showTitle("caregiver-messages-title");
  }
  /** Sidebar and drawer destinations. Choosing the screen you are on does nothing (it would restart a lesson). */
  function navigate(id: string) {
    if (id === learnerView) return;
    // From the chat, the item for the screen it came from returns to it (back arrow), never restarts it.
    if (learnerView === "chat" && ((id === "explore" && returnToGuide) || (id === "cards" && returnToGame))) return leaveChat();
    // Leaving Explore by the menu: mark its history entry as Home so the browser Back button does not need an extra press.
    if (learnerView === "explore" && window.history?.state?.careCompanionView === "explore") window.history.replaceState({ ...window.history.state, careCompanionView: "home" }, "");
    if (id === "home") goHome();
    else if (id === "explore") openExplore();
    else if (id === "cards") openGames();
    else if (id === "health" || id === "household") openReference(id);
    else if (id === "messages") openMessages();
    else if (id === "info") openInfo();
  }
  /** The chat is an inner screen: back returns to the lesson or game it was opened from, otherwise Home. */
  function leaveChat() {
    if (returnToGuide) { setLearnerView("explore"); showTitle("howto-title"); }
    else if (returnToGame) { setLearnerView("cards"); showTitle("game-title", "card-detail-title", "explore-title"); }
    else goHome();
  }
  useEffect(() => {
    if (mode !== "end-user") return;
    if (window.history?.state?.careCompanionView === "explore") window.history.replaceState({ ...window.history.state, careCompanionView: "home" }, "");
    const pop = (event: PopStateEvent) => {
      const view = event.state?.careCompanionView === "explore" ? "explore" : "home";
      if (!(view === "explore" && exploreScope && readActiveGuide(exploreScope))) { clearActiveGuide(); setExploreSession(current => current + 1); }
      setLearnerView(view);
      showTitle(view === "home" ? "learning-home-title" : "howto-title");
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, [mode, exploreScope]);
  /** Opens the chat with a question typed in for the parent to review; an existing draft is kept above it. Nothing is sent. */
  function prepareQuestion(question: string) {
    setDraftNotice(message.trim() ? labels.draftKept : labels.draftReady);
    setMessage(current => current.trim() ? `${current}\n\n${question}` : question);
    openConversation(true);
  }
  function prepareCardQuestion(card: CatalogCard) {
    prepareQuestion(lang === "my" ? `${card.suit} ${card.rank} အကြောင်း ရှင်းပြပေးပါ။` : `Please explain ${card.suit} ${card.rank}.`);
  }
  useEffect(() => {
    if (mode !== "end-user") return;
    const reopen = () => { if (learnerView === "explore" || (learnerView === "chat" && returnToGuide)) return; setLearnerView("home"); focusQuestion.current = false; };
    const visibility = () => { if (!document.hidden) reopen(); };
    window.addEventListener("pageshow", reopen);
    document.addEventListener("visibilitychange", visibility);
    return () => { window.removeEventListener("pageshow", reopen); document.removeEventListener("visibilitychange", visibility); };
  }, [mode, learnerView, returnToGuide]);
  useEffect(() => {
    if (mode !== "end-user" || !exploreScope) return;
    let cancelled = false;
    const stored = readActiveGuide(exploreScope);
    Promise.resolve().then(() => { if (!cancelled && stored) { setLearnerView("explore"); window.history?.replaceState({ ...window.history.state, careCompanionView: "explore" }, ""); } });
    return () => { cancelled = true; };
  }, [mode, exploreScope]);
  useEffect(() => {
    if (mode === "end-user" && learnerView === "chat" && focusQuestion.current) {
      focusQuestion.current = false;
      inputHandle.current?.focus();
    }
  }, [learnerView, mode]);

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
    if (mode === "end-user" && learnerView !== "chat") { initiallyPositioned.current = false; return; }
    const box = scrollBox();
    if (scrollSent.current && box) {
      scrollSent.current = false;
      box.scrollTop = box.scrollHeight;
    }
    if (mode === "end-user" && prepend.current && box) {
      restorePrependedScroll(box, prepend.current);
      prepend.current = null;
      return;
    }
    if (isLoadingHistory || initiallyPositioned.current) return;
    initiallyPositioned.current = true;
    if (mode === "end-user") {
      if (box) box.scrollTop = box.scrollHeight;
    } else if (messages.length && adjustInitialPhotos.current) conversationEnd.current?.scrollIntoView({ block: "end", behavior: "instant" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoadingHistory, messages, mode, learnerView]);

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
      const box = scrollBox();
      if (box) prepend.current = { height: box.scrollHeight, top: box.scrollTop };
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

  // iOS Safari may resize the visual viewport rather than the layout viewport
  // when its keyboard opens. Do not override pinch-zoom or conversation scroll.
  useEffect(() => {
    // Only touch screens have an on-screen keyboard. On a laptop, Safari's scroll bounce moves the visual viewport,
    // and reacting to it changed the page height mid-scroll (the page "fought" the trackpad).
    if (mode !== "end-user" || !window.visualViewport || !window.matchMedia?.("(pointer: coarse)").matches) return;
    const viewport = window.visualViewport;
    const resize = () => {
      if (viewport.scale !== 1) return;
      // The space the on-screen keyboard takes from the bottom of the layout viewport (0 without a keyboard).
      const inset = window.innerHeight - viewport.height - viewport.offsetTop;
      chatLayout.current?.style.setProperty("--keyboard-inset", `${inset >= 120 ? inset : 0}px`);
    };
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
    };
  }, [mode]);

  const sendMessage = async (retry?: PendingSend) => {
    if ((!retry && (message.trim() === "" && !image)) || isLoading || isLoadingHistory || sending.current || (mode === "end-user" && pendingSend && !retry)) return;
    sending.current = true;
    if (mode === "end-user") { setLearnerView("chat"); setDraftNotice(""); }

    const userMessage = retry?.text ?? message.trim();
    const selectedImage = retry?.image ?? image;
    const localId = retry?.id ?? `local-${Date.now()}`;
    if (mode === "end-user") {
      setPendingSend({ id: localId, text: userMessage, image: selectedImage, status: "sending" });
      if (!retry) setMessages(current => [...current, { id: localId, sender: "user", text: userMessage, image: selectedImage }]);
      scrollSent.current = true;
      setImage(null);
    }
    setMessage("");
    setError("");
    setIsLoading(true);

    const formData = new FormData();
    if (mode === "caregiver") formData.append("profileId", profileId);
    formData.append("message", userMessage);
    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let preparing = true;
    let dailyLimitReached = false, signedOut = false;
    try {
      if (userMessage.length > maxMessageChars) throw new Error("Message too large.");
      if (selectedImage) formData.append("image", await prepareCompanionChatImage(selectedImage));
      if ((await new Response(formData).blob()).size > IMAGE_PAYLOAD_BYTES - 1024) throw new Error("Request too large.");
      preparing = false;
      timeout = setTimeout(() => controller.abort(), 120_000);
      const response = await fetch("/api/chat", { method: "POST", body: formData, signal: controller.signal });
      if (response.status === 401 || response.status === 403) signedOut = true;
      if (response.status === 429 && response.headers.get("content-type")?.includes("application/json")) {
        const failure = await response.json();
        dailyLimitReached = failure.code === "daily_ai_limit";
      }
      if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) {
        throw new Error("Could not send your message. Please try again.");
      }
      const data = await response.json();
      if (typeof data.reply !== "string") throw new Error("Invalid response");

      setMessages((current) => [
        ...current,
        ...(mode === "caregiver" ? [{ sender: "user" as const, text: userMessage, image: selectedImage }] : []),
        {
          sender: "assistant",
          text: data.reply,
          ...(Array.isArray(data.cardPreviews) ? { cardPreviews: data.cardPreviews } : {}),
          ...(data.referencePhoto ? { referencePhoto: data.referencePhoto } : {}),
        },
      ]);
      setImage(null);
      setPendingSend(null);
    } catch {
      // Offline or signed out: the message certainly did not arrive, so offer a plain resend.
      const offline = typeof navigator !== "undefined" && navigator.onLine === false;
      const notSent = preparing || signedOut || offline;
      if (mode === "caregiver") setMessage(userMessage);
      else setPendingSend({ id: localId, text: userMessage, image: selectedImage, status: notSent ? "retry" : "uncertain" });
      setError(signedOut
        ? "You were disconnected from Slow Tech. This is not something you did. Your message is kept — reconnect, then send it again."
        : offline
        ? "You are offline, so your message was not sent. It is kept here — send it again when you are back online."
        : dailyLimitReached
        ? "Care Companion has reached today’s message limit. Please come back tomorrow."
        : preparing
        ? "Could not prepare your message. Use a JPEG, PNG or WebP image up to 5 MB and try a shorter message."
        : mode === "end-user" ? "We could not confirm your message. It may have gone through. Check the conversation before sending it again." : "Could not send your message. Please try again.");
    } finally {
      if (timeout) clearTimeout(timeout);
      sending.current = false;
      setIsLoading(false);
    }
  };

  const checkConversation = async () => {
    if (sending.current || !pendingSend) return;
    sending.current = true;
    setIsLoading(true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);
    try {
      const response = await fetch("/api/chat", { cache: "no-store", signal: controller.signal });
      if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) throw new Error();
      const data = await response.json();
      if (!Array.isArray(data.messages)) throw new Error();
      const latest: ChatMessage[] = data.messages;
      // History is authoritative. Remove local placeholders, merge by persisted
      // identity, and retain older paginated rows. Never infer delivery from text.
      setMessages(current => [...current.filter(item => item.id && !item.id.startsWith("local-") && !latest.some(saved => saved.id === item.id)), ...latest]);
      setPendingSend(current => current ? { ...current, status: "checked" } : null);
      setError("The latest conversation is shown. We cannot confirm this message’s status. Your words are kept below; please check before sending them again.");
      void loadHistoryPhotos(latest, controller.signal, "", setMessages);
    } catch {
      setError("We could not check the conversation. Your message is still here. Please try checking again.");
    } finally {
      clearTimeout(timeout);
      sending.current = false;
      setIsLoading(false);
    }
  };

  const content = (<>
      {mode === "caregiver" && <Link href="/dashboard" className="cc-link cc-link-target mb-2 self-start">← Caregiver dashboard</Link>}
      {notice.enabled && notice.message && <p role="status" data-admin-notice className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-base text-amber-950">{notice.message}</p>}
      {mode === "end-user" && <OfflineBanner language={lang === "my" ? "my" : "en"} stillWorks={lang === "my" ? "ကတ်ဂိမ်းများနှင့် မျက်နှာပြင်ပေါ်ရှိ သင်ခန်းစာကို ဆက်သုံးနိုင်ပါသည်။" : "Card games and the lesson on screen still work."} />}
      {mode === "end-user" && learnerView === "home" && <div className="learning-surface *:mx-auto *:w-full *:max-w-5xl" data-learning-surface><LearnerHome name={profileName} labels={labels} suggestionsTitle={exploreCopy.suggestions} suggestions={[{ id: "maps", title: exploreCopy.maps, task: "How do I use Google Maps?" }, { id: "grab", title: exploreCopy.grab, task: "How do I book a Grab taxi?" }, { id: "wifi", title: exploreCopy.wifi, task: "How do I connect to Wi-Fi?" }]} onAsk={() => openConversation(true)} onStartLesson={task => { setExploreStartTask(task); openExplore(); }} onStartShared={(id, title) => { setExploreStartTask(title, id); openExplore(); }} showExplore={features.explore} showGames={features.cardGames} messagesBanner={features.caregiverHelp ? <CaregiverMessagesTile variant="banner" language={lang === "my" ? "my" : "en"} onOpen={openMessages} /> : null} onExplore={openExplore} onGames={openGames} onHealth={() => openReference("health")} onHousehold={() => openReference("household")} /></div>}
      {mode === "end-user" && <div hidden={learnerView !== "explore"} className="learning-surface *:mx-auto *:w-full *:max-w-5xl" data-learning-surface><Explore key={`${exploreScope || "unscoped"}:${exploreSession}`} onAskAi={prepareQuestion} caregiverHelp={features.caregiverHelp} lessonPhotos={features.lessonPhotos} voiceEnabled={voiceEnabled} scope={exploreScope} language={profileLanguage} active={learnerView === "explore"} onHome={() => { goHome(); if (window.history?.state?.careCompanionView === "explore") window.history.back(); }} /></div>}
      {mode === "end-user" && <div hidden={learnerView !== "cards"} className="learning-surface *:mx-auto *:w-full *:max-w-5xl" data-learning-surface><CardLearningGame language={profileLanguage} learnerId={learnerProgressId} active={learnerView === "cards"} onPrepareQuestion={prepareCardQuestion} /></div>}
      {mode === "end-user" && learnerView === "messages" && features.caregiverHelp && <div className="learning-surface *:mx-auto *:w-full *:max-w-5xl" data-learning-surface><CaregiverMessages language={lang === "my" ? "my" : "en"} /></div>}
      {mode === "end-user" && (learnerView === "health" || learnerView === "household") && <div className="learning-surface *:mx-auto *:w-full *:max-w-5xl" data-learning-surface><ReferenceInformation key={learnerView} kind={learnerView === "health" ? "health" : "home"} language={profileLanguage} showMedications={features.medications} /></div>}
      {mode === "end-user" && learnerView === "info" && <div className="learning-surface" data-learning-surface><MyInfo labels={labels} onHealth={() => openReference("health")} onHousehold={() => openReference("household")} showMedications={features.medications} /></div>}
      {mode === "caregiver" && <><h1 className="cc-title text-3xl">Hello, {profileName}</h1><p className="mt-2 text-muted">How can I help you today?</p></>}

      {mode === "end-user" && learnerView === "chat" && <LearnerChat labels={labels} language={profileLanguage}
        messages={messages} isLoadingHistory={isLoadingHistory} isLoading={isLoading} nextCursor={nextCursor} isLoadingEarlier={isLoadingEarlier} onLoadEarlier={() => void loadEarlier()}
        pendingSend={pendingSend} onRetryOrCheck={() => void (pendingSend?.status === "retry" ? sendMessage(pendingSend) : checkConversation())}
        onKeepText={() => {
          if (!pendingSend) return;
          setMessage(current => current ? `${current} ${pendingSend.text}` : pendingSend.text);
          if (pendingSend.image && !image) setImage(pendingSend.image);
          setMessages(current => current.filter(item => item.id !== pendingSend.id));
          setPendingSend(null);
          setError("Please check the conversation before sending your draft again.");
        }}
        error={error} draftNotice={draftNotice} message={message} maxMessageChars={maxMessageChars} onMessageChange={setMessage} onSend={() => void sendMessage()}
        image={image} previewUrl={objectUrl} onPickPhoto={setImage} onRemovePhoto={() => { setImage(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
        voice={features.voiceInput ? <VoiceInput label={labels.speak} disabled={isLoading || isLoadingHistory || Boolean(pendingSend)} onTranscript={text => setMessage(current => current ? `${current} ${text}` : text)} /> : null}
        rootRef={chatRoot} fileInputRef={fileInputRef} inputHandle={inputHandle} />}
      {mode === "caregiver" && <>
        <div ref={conversation} data-conversation aria-busy={isLoadingHistory} className="mt-8 flex flex-col gap-4" role="log" aria-label="Conversation" aria-live="polite" aria-relevant="additions">
          <div data-history-content className="contents">
          <div className="max-w-xl rounded-2xl border border-line bg-surface p-4 text-ink shadow-card">
            <p>Welcome back. I’m ready whenever you need help.</p>
          </div>
          {isLoadingHistory && <p role="status">Loading conversation…</p>}
          {messages.map((msg, index) => (
            <div
              key={msg.id ?? `${index}-${msg.sender}`}
              className={msg.sender === "user"
                ? "cc-rise ml-auto max-w-xl rounded-2xl rounded-br-md bg-primary p-4 text-on-primary"
                : "cc-rise mr-auto max-w-xl rounded-2xl rounded-bl-md border border-line bg-surface p-4 text-ink shadow-card"}
            >
              {msg.sender === "assistant" && msg.cardPreviews?.map(card => (
                <LearningCardPreview key={card.id} card={card} inlineViewer={false} language={profileLanguage} />
              ))}
              {msg.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={objectUrl(msg.image)} alt="Uploaded" className="mb-2 max-w-xs rounded-2xl" />
              )}
              {msg.referencePhoto && (
                <div className="mb-3">
                  <p className="mb-1 text-xs font-medium text-gray-600">Reference photo: {msg.referencePhoto.name}</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={msg.referencePhoto.dataUrl}
                    onLoad={() => {
                      if (msg.id && initiallyPositioned.current && adjustInitialPhotos.current) {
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

          {isLoading && <div role="status" className="cc-rise mr-auto max-w-xl rounded-2xl rounded-bl-md border border-line bg-surface p-4 text-muted">Thinking...</div>}
          <div ref={conversationEnd} aria-hidden="true" />
          </div>
        </div>

        {error && <div role="alert" className="cc-alert cc-alert-danger mt-4 flex-col" data-chat-error><p>{error}</p>{error.startsWith("Could not load conversation") && <button type="button" className="mt-2 rounded-lg border px-4 py-2 font-semibold" onClick={() => window.location.reload()}>Try again</button>}</div>}

        <div data-composer className="mt-8 rounded-card border border-line bg-surface p-3 shadow-raised">
          {image && <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={objectUrl(image)} alt="Selected" className="max-w-xs rounded-2xl" />
          </div>}
          <div className="flex items-center gap-2 rounded-2xl">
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
              maxLength={maxMessageChars}
              aria-label="Your message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              onKeyDown={(event) => {
                // Ignore Enter while an input method is still composing a character.
                if (event.key !== "Enter" || event.nativeEvent.isComposing || event.keyCode === 229) return;
                event.preventDefault();
                void sendMessage();
              }}
              className="min-h-11 flex-1 rounded-control px-3 text-lg placeholder:text-muted"
            />
            <button type="button" className="cc-btn cc-btn-ghost px-3" data-learner-photo aria-label="Attach image" title="Choose or take a photo" onClick={() => fileInputRef.current?.click()}><Icon name="camera" /></button>
            <button type="button" className="cc-btn cc-btn-ghost px-3" aria-label="Audio input"><Icon name="mic" /></button>
            <button
              type="button"
              disabled={isLoading || isLoadingHistory}
              onClick={() => void sendMessage()}
              className="cc-btn cc-btn-primary"
            >
              Send
            </button>
          </div>
        </div>
      </>}
  </>);

  if (mode !== "end-user") {
    return (
      <main ref={chatLayout} className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col bg-canvas p-4 text-ink sm:p-8">
        {content}
      </main>
    );
  }
  const navItems: CompanionNavItem[] = [
    { id: "home", label: labels.homeShort, icon: House },
    { id: "chat", label: labels.askShort, icon: MessageCircle },
    ...(features.explore ? [{ id: "explore", label: labels.explore, icon: Compass }] : []),
    ...(features.cardGames ? [{ id: "cards", label: labels.games, icon: Layers, wideOnly: true }] : []),
    ...(features.caregiverHelp ? [{ id: "messages", label: labels.messagesNav, icon: Mail }] : []),
    { id: "info", label: labels.myInfo, icon: UserRound },
  ];
  const titles: Record<typeof learnerView, string> = { home: `${labels.hello}, ${profileName}!`, explore: labels.explore, cards: labels.games, health: labels.healthInformation, household: labels.homeInformation, messages: labels.messages, chat: labels.ask, info: labels.myInfo };
  return (
    <CompanionShell appName={labels.appName} menuLabel={labels.menu} items={navItems} current={learnerView} onSelect={id => id === "chat" ? openConversation(true) : navigate(id)}
      title={titles[learnerView]} back={learnerView === "chat" && (returnToGuide || returnToGame) ? { label: returnToGuide ? exploreCopy.backGuide : labels.games, onClick: leaveChat } : undefined}
      homeBack={{ label: labels.backHome, onClick: () => navigate("home") }}
      accountMenu={<CompanionLogout asAccount accountName={profileName} showMedications={features.medications} language={profileLanguage} />} accountMenuSmall={<CompanionLogout asAccount look="light" accountName={profileName} showMedications={features.medications} language={profileLanguage} />}>
      <section ref={chatLayout} lang={lang} data-learner-view={learnerView} data-parent-chat="true" className="flex h-full flex-col text-ink">
        {content}
      </section>
    </CompanionShell>
  );
}
