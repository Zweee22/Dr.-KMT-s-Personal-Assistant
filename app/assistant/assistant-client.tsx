"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

type ChatMessage = {
  sender: "user" | "assistant";
  text: string;
  image?: File | null;
  referencePhoto?: { dataUrl: string; name: string };
};

export default function AssistantClient({
  profileId,
  profileName,
}: {
  profileId: string;
  profileName: string;
}) {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [image, setImage] = useState<File | null>(null);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const controller = new AbortController();

    const loadHistory = async () => {
      setIsLoadingHistory(true);
      setError("");
      try {
        const response = await fetch(
          `/api/chat?profileId=${encodeURIComponent(profileId)}`,
          { signal: controller.signal }
        );
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load chat history.");
        setMessages(data.messages || []);
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(loadError instanceof Error ? loadError.message : "Could not load chat history.");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoadingHistory(false);
      }
    };

    void loadHistory();
    return () => controller.abort();
  }, [profileId]);

  const sendMessage = async () => {
    if ((message.trim() === "" && !image) || isLoading) return;

    const userMessage = message.trim();
    const selectedImage = image;
    setMessage("");
    setError("");
    setIsLoading(true);

    const formData = new FormData();
    formData.append("profileId", profileId);
    formData.append("message", userMessage);
    if (selectedImage) formData.append("image", selectedImage);

    try {
      const response = await fetch("/api/chat", { method: "POST", body: formData });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not send message.");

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
    } catch (sendError) {
      setMessage(userMessage);
      setError(sendError instanceof Error ? sendError.message : "Could not send message.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col p-8">
      <Link href="/dashboard" className="mb-4 text-sm text-gray-600">← Caregiver dashboard</Link>
      <h1 className="text-3xl font-bold">Hello, {profileName}</h1>
      <p className="mt-2 text-gray-600">How can I help you today?</p>

      <div className="mt-8 flex flex-col gap-4">
        <div className="max-w-xl rounded-2xl bg-gray-100 p-4">
          <p>Welcome back. I&apos;m ready whenever you need help.</p>
        </div>

        {isLoadingHistory && <p role="status">Loading conversation…</p>}
        {messages.map((msg, index) => (
          <div
            key={`${index}-${msg.sender}`}
            className={msg.sender === "user"
              ? "ml-auto max-w-xl rounded-2xl bg-blue-500 p-4 text-white"
              : "mr-auto max-w-xl rounded-2xl bg-gray-200 p-4"}
          >
            {msg.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={URL.createObjectURL(msg.image)} alt="Uploaded" className="mb-2 max-w-xs rounded-2xl" />
            )}
            {msg.referencePhoto && (
              <div className="mb-3">
                <p className="mb-1 text-xs font-medium text-gray-600">Reference photo: {msg.referencePhoto.name}</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={msg.referencePhoto.dataUrl}
                  alt={`Reference photo: ${msg.referencePhoto.name}`}
                  className="mb-2 max-h-80 max-w-full rounded-xl object-contain"
                />
              </div>
            )}
            {msg.text}
          </div>
        ))}

        {isLoading && <div className="mr-auto max-w-xl rounded-2xl bg-gray-200 p-4">Thinking...</div>}
      </div>

      {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}

      <div className="mt-8 rounded-2xl border p-3">
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={URL.createObjectURL(image)} alt="Selected" className="max-w-xs rounded-2xl" />
        )}
        <div className="mt-8 flex items-center gap-3 rounded-2xl">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => setImage(event.target.files?.[0] || null)}
          />
          <input
            type="text"
            placeholder="Ask me anything..."
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void sendMessage();
            }}
            className="flex-1 text-lg outline-none"
          />
          <button type="button" className="text-2xl" aria-label="Attach image" onClick={() => fileInputRef.current?.click()}>📷</button>
          <button type="button" className="text-2xl" aria-label="Audio input">🎤</button>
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
    </main>
  );
}
