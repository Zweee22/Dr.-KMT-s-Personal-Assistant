"use client";

// The parent's chat in the learner album look (docs/acceptance/Companion_Redesign.md, C4). The conversation flows in
// the page; the message box sticks to the bottom of the screen (above the phone bottom bar). assistant-client keeps
// the reading position (it scrolls the page: `data-chat-scroll` marks the conversation) and focuses the box via
// `inputHandle`. "View earlier messages" stays an explicit button.
import Link from "next/link";
import type { ReactNode, RefObject } from "react";
import type { LearnerLabels } from "@/lib/learner-copy";
import type { LearningCardPreview as CardPreview } from "@/lib/learning-cards";
import { AlertGlyph, ArrowRight, CameraGlyph, LogoArt } from "@/app/ui/portal/line-art";
import LearningCardPreview from "./learning-card-preview";
import LearningReply from "./learning-reply";

export type LearnerChatMessage = {
  id?: string;
  hasReferencePhoto?: boolean;
  photoUnavailable?: boolean;
  sender: "user" | "assistant";
  text: string;
  image?: File | null;
  referencePhoto?: { dataUrl: string; name: string };
  cardPreviews?: CardPreview[];
};
export type LearnerPendingSend = { id: string; text: string; image: File | null; status: "sending" | "retry" | "uncertain" | "checked" };

export default function LearnerChat({
  labels, language, messages, isLoadingHistory, isLoading, nextCursor, isLoadingEarlier, onLoadEarlier,
  pendingSend, onRetryOrCheck, onKeepText, error, draftNotice,
  message, maxMessageChars, onMessageChange, onSend, image, previewUrl, onPickPhoto, onRemovePhoto, voice, rootRef, fileInputRef, inputHandle,
}: {
  labels: LearnerLabels; language?: string | null;
  messages: LearnerChatMessage[]; isLoadingHistory: boolean; isLoading: boolean;
  nextCursor: string | null; isLoadingEarlier: boolean; onLoadEarlier: () => void;
  pendingSend: LearnerPendingSend | null; onRetryOrCheck: () => void; onKeepText: () => void;
  error: string; draftNotice: string;
  message: string; maxMessageChars: number; onMessageChange: (value: string) => void; onSend: () => void;
  image: File | null; previewUrl: (file: Blob) => string; onPickPhoto: (file: File | null) => void; onRemovePhoto: () => void;
  /** The Speak control (its own component), or null when voice input is switched off. */
  voice: ReactNode;
  /** Root element of the chat. */
  rootRef: RefObject<HTMLDivElement | null>;
  fileInputRef: RefObject<HTMLInputElement | null>;
  /** The question box, so the client can focus it. */
  inputHandle: RefObject<HTMLTextAreaElement | null>;
}) {
  const busy = isLoading || isLoadingHistory;
  return (
    <div ref={rootRef} className="pt-chatroom" data-learner-chat>
      <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={event => onPickPhoto(event.target.files?.[0] || null)} />
      <ol className="pt-thread" aria-label={labels.conversation} aria-busy={isLoadingHistory} data-chat-scroll>
        {isLoadingHistory
          ? <li className="pt-thread-loading" role="status" aria-label={labels.loading}><div className="pt-skel is-bubble" /><div className="pt-skel is-bubble is-mine" /><div className="pt-skel is-bubble" /></li>
          : <>
            {nextCursor && <li className="pt-thread-earlier"><button type="button" className="pt-btn is-ghost" disabled={isLoadingEarlier} aria-busy={isLoadingEarlier || undefined} data-history-earlier onClick={onLoadEarlier}>{isLoadingEarlier ? "Loading earlier messages…" : "View earlier messages"}</button></li>}
            <li className="pt-msg is-assistant" data-sender="assistant"><span className="pt-msg-avatar" aria-hidden="true"><LogoArt /></span><div className="pt-msg-body"><div className="pt-bubble">{labels.greeting}</div></div></li>
            {messages.map((msg, index) => (
              <li key={msg.id ?? `${index}-${msg.sender}`} className={`pt-msg is-${msg.sender}`} data-sender={msg.sender}>
                {msg.sender === "assistant" && <span className="pt-msg-avatar" aria-hidden="true"><LogoArt /></span>}
                <div className="pt-msg-body">
                  {msg.sender === "assistant" && msg.cardPreviews?.map(card => <LearningCardPreview key={card.id} card={card} inlineViewer language={language} />)}
                  {msg.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="pt-msg-photo" src={previewUrl(msg.image)} alt="Uploaded" />
                  )}
                  {msg.hasReferencePhoto && !msg.referencePhoto && <div className="pt-stack is-tight" data-historical-photo><p>Saved reference photo</p><p className="pt-meta" role="status">{msg.photoUnavailable ? "Photo unavailable" : "Loading photo…"}</p></div>}
                  {msg.referencePhoto && (
                    <figure className="pt-figure" data-historical-photo={msg.hasReferencePhoto ? true : undefined}>
                      <figcaption className="pt-meta">Reference photo: {msg.referencePhoto.name}</figcaption>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={msg.referencePhoto.dataUrl} alt={`Reference photo: ${msg.referencePhoto.name}`} />
                    </figure>
                  )}
                  <div className="pt-bubble">{msg.sender === "assistant" ? <LearningReply text={msg.text} /> : msg.text}</div>
                </div>
              </li>
            ))}
            {isLoading && <li className="pt-msg is-assistant" data-sender="assistant"><span className="pt-msg-avatar" aria-hidden="true"><LogoArt /></span><div className="pt-msg-body"><div className="pt-bubble" role="status"><span className="pt-typing" aria-hidden="true"><i /><i /><i /></span>{pendingSend?.status === "sending" ? "Care Companion is replying…" : "Checking conversation…"}</div></div></li>}
          </>}
      </ol>

      <form className="pt-composer" onSubmit={event => { event.preventDefault(); onSend(); }}>
        {error && <div className="pt-notice is-error" role="alert" data-chat-error><AlertGlyph /><div className="pt-stack is-tight"><p>{error}</p>
          {error.startsWith("Could not load conversation") ? <div className="pt-row"><button type="button" className="pt-btn is-soft" onClick={() => window.location.reload()}>Try again</button></div>
            : error.startsWith("You were disconnected") ? <div className="pt-row"><Link className="pt-btn is-soft" href="/companion">Reconnect</Link></div> : null}
        </div></div>}
        {draftNotice && <p className="pt-meta" role="status">{draftNotice}</p>}
        {pendingSend && pendingSend.status !== "sending" && <section className="pt-composer-pending" aria-label="Message status">
          {pendingSend.status === "checked" && <><p className="pt-meta">Your saved draft (delivery not confirmed):</p><p>{pendingSend.text}</p>{pendingSend.image && <p className="pt-meta">Your attached photo is also kept for this visit.</p>}</>}
          <div className="pt-row">
            <button type="button" className="pt-btn is-primary" disabled={isLoading} onClick={onRetryOrCheck}>{pendingSend.status === "retry" ? "Retry message" : "Check conversation"}</button>
            {(pendingSend.status === "checked" || pendingSend.status === "retry") && <button type="button" className="pt-btn is-ghost" disabled={isLoading} onClick={onKeepText}>Keep text in input</button>}
          </div>
        </section>}
        {image && <div className="pt-composer-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl(image)} alt={labels.selectedPhoto} />
          <button type="button" className="pt-btn is-ghost" onClick={onRemovePhoto}>{labels.removePhoto}</button>
        </div>}
        <div className="pt-composer-box">
          <textarea id="learner-question" ref={inputHandle} className="pt-composer-input" aria-label={labels.question} placeholder={labels.placeholder} value={message} rows={1} data-max-rows={5}
            onChange={event => onMessageChange(event.target.value.slice(0, maxMessageChars))}
            onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); onSend(); } }} />
          <div className="pt-composer-actions">
            <button type="button" className="pt-btn is-ghost pt-composer-tool" disabled={Boolean(pendingSend)} data-learner-photo onClick={() => fileInputRef.current?.click()}><CameraGlyph /><span className="pt-tool-label">{labels.photo}</span></button>
            {voice}
            <button type="button" className="pt-btn is-primary pt-composer-send" aria-label={labels.send} disabled={busy || Boolean(pendingSend)} onClick={() => onSend()}>{labels.send}<ArrowRight /></button>
          </div>
        </div>
        {voice && <p className="pt-meta pt-composer-help" data-chat-system><span data-dictation-help>{labels.voiceHelp}</span></p>}
      </form>
    </div>
  );
}
