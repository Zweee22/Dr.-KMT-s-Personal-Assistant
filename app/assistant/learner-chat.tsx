"use client";

// The parent's chat, built from the Astryx AI Chat template (docs/Companion_Layout.md, L3): ChatLayout owns the
// scroll box (opens at the newest message, follows new ones, keeps the composer above the on-screen keyboard) and
// the "scroll to latest" button; ChatMessageList/ChatMessage/ChatMessageBubble draw the conversation; ChatComposer
// holds the question box, Photo, Speak and Send.
// "View earlier messages" stays an explicit button (not loading by itself on scroll); the parent keeps the reading
// position through `onLoadEarlier` + `restorePrependedScroll` in assistant-client.
import { Camera } from "lucide-react";
import type { ReactNode, RefObject } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { ChatComposer, ChatComposerInput, ChatLayout, ChatMessage, ChatMessageBubble, ChatMessageList, ChatSystemMessage, type ChatComposerInputHandle } from "@astryxdesign/core/Chat";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { LearnerLabels } from "@/lib/learner-copy";
import type { LearningCardPreview as CardPreview } from "@/lib/learning-cards";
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
  /** Root element: assistant-client finds the chat's scroll box in it to keep the reading position. */
  rootRef: RefObject<HTMLDivElement | null>;
  fileInputRef: RefObject<HTMLInputElement | null>;
  inputHandle: RefObject<ChatComposerInputHandle | null>;
}) {
  const busy = isLoading || isLoadingHistory;
  const drawerItems = [
    error ? <Banner key="error" role="alert" status="error" title={error} collapsible={false} data-chat-error
      endContent={error.startsWith("Could not load conversation") ? <Button label="Try again" onClick={() => window.location.reload()} /> : error.startsWith("You were disconnected") ? <Button label="Reconnect" href="/companion" /> : undefined} /> : null,
    draftNotice ? <Text key="draft" as="p" role="status" color="secondary">{draftNotice}</Text> : null,
    pendingSend && pendingSend.status !== "sending" ? <VStack key="pending" gap={3} as="section" aria-label="Message status">
      {pendingSend.status === "checked" && <><Text as="p">Your saved draft (delivery not confirmed):</Text><Text as="p">{pendingSend.text}</Text>{pendingSend.image && <Text as="p">Your attached photo is also kept for this visit.</Text>}</>}
      <HStack gap={3} wrap="wrap">
        <Button size="lg" isDisabled={isLoading} label={pendingSend.status === "retry" ? "Retry message" : "Check conversation"} onClick={onRetryOrCheck} />
        {(pendingSend.status === "checked" || pendingSend.status === "retry") && <Button size="lg" isDisabled={isLoading} label="Keep text in input" onClick={onKeepText} />}
      </HStack>
    </VStack> : null,
    image ? <HStack key="photo" gap={3} vAlign="center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={previewUrl(image)} alt={labels.selectedPhoto} className="max-h-24 max-w-40 rounded-xl object-contain" />
      <Button size="lg" label={labels.removePhoto} onClick={onRemovePhoto} />
    </HStack> : null,
  ].filter(Boolean);

  return (
    <VStack ref={rootRef} className="min-h-0 flex-1" data-learner-chat>
      <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={event => onPickPhoto(event.target.files?.[0] || null)} />
      <ChatLayout density="spacious" style={{ flex: 1, minHeight: 0 }}
        composer={<ChatComposer
          onSubmit={() => onSend()}
          input={<ChatComposerInput id="learner-question" handleRef={inputHandle} label={labels.question} placeholder={labels.placeholder} value={message} maxRows={5}
            onChange={value => onMessageChange(value.slice(0, maxMessageChars))} onSubmit={() => onSend()} />}
          headerActions={<Button variant="ghost" size="lg" isDisabled={Boolean(pendingSend)} icon={<Icon icon={Camera} color="inherit" />} label={labels.photo} data-learner-photo onClick={() => fileInputRef.current?.click()} />}
          sendActions={voice}
          sendButton={<Button variant="primary" size="lg" isDisabled={busy || Boolean(pendingSend)} label={labels.send} onClick={() => onSend()} />}
          drawer={drawerItems.length ? <VStack gap={3}>{drawerItems}</VStack> : undefined} />}>
        <ChatMessageList aria-label={labels.conversation} aria-busy={isLoadingHistory}>
          {isLoadingHistory
            ? <VStack gap={3} role="status" aria-label={labels.loading}><Skeleton height={56} /><Skeleton height={56} index={1} /><Skeleton height={56} index={2} /></VStack>
            : <>
              {nextCursor && <HStack hAlign="center"><Button variant="ghost" size="lg" isLoading={isLoadingEarlier} label={isLoadingEarlier ? "Loading earlier messages…" : "View earlier messages"} data-history-earlier onClick={onLoadEarlier} /></HStack>}
              <ChatMessage sender="assistant"><ChatMessageBubble>{labels.greeting}</ChatMessageBubble></ChatMessage>
              {messages.map((msg, index) => (
                <ChatMessage key={msg.id ?? `${index}-${msg.sender}`} sender={msg.sender}>
                  {msg.sender === "assistant" && msg.cardPreviews?.map(card => <LearningCardPreview key={card.id} card={card} inlineViewer language={language} />)}
                  {msg.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={previewUrl(msg.image)} alt="Uploaded" className="max-w-xs rounded-2xl" />
                  )}
                  {msg.hasReferencePhoto && !msg.referencePhoto && <VStack gap={1} data-historical-photo><Text as="p">Saved reference photo</Text><Text role="status" color="secondary">{msg.photoUnavailable ? "Photo unavailable" : "Loading photo…"}</Text></VStack>}
                  {msg.referencePhoto && (
                    <VStack gap={2} data-historical-photo={msg.hasReferencePhoto ? true : undefined}>
                      <Text as="p" color="secondary">Reference photo: {msg.referencePhoto.name}</Text>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={msg.referencePhoto.dataUrl} alt={`Reference photo: ${msg.referencePhoto.name}`} className="max-h-80 max-w-full rounded-xl object-contain" />
                    </VStack>
                  )}
                  <ChatMessageBubble>{msg.sender === "assistant" ? <LearningReply text={msg.text} /> : msg.text}</ChatMessageBubble>
                </ChatMessage>
              ))}
              {isLoading && <ChatMessage sender="assistant"><ChatMessageBubble role="status">{pendingSend?.status === "sending" ? "Care Companion is replying…" : "Checking conversation…"}</ChatMessageBubble></ChatMessage>}
              {voice && <ChatSystemMessage><span data-dictation-help>{labels.voiceHelp}</span></ChatSystemMessage>}
            </>}
        </ChatMessageList>
      </ChatLayout>
    </VStack>
  );
}
