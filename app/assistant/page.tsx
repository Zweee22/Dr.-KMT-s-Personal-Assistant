"use client";

import { useState, useRef } from "react";
export default function Chat() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<
  { sender: string; text: string; image?: File | null }[]
>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [image, setImage] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

const sendMessage = async () => {
  if (message.trim() === "" && !image) return;

  const userMessage = message;

  setMessages([
    ...messages,
    { sender: "user", text: userMessage, image },
  ]);

  setMessage("");
setIsLoading(true);
const formData = new FormData();
formData.append(
  "messages",
  JSON.stringify([
    ...messages,
    { sender: "user", text: userMessage },
  ])
);
if (image) {
  formData.append("image", image);
}
  const response = await fetch("/api/chat", {
  method: "POST",
 body: formData,
});

  const data = await response.json();
  console.log(data);

  setMessages((current) => [
    ...current,
    { sender: "assistant", text: data.reply },
  ]);
  setImage(null);
  setIsLoading(false);
};
  return (
    <main className="flex min-h-screen flex-col p-8">

      <h1 className="text-3xl font-bold">
        Hello, Dr. KMT
      </h1>

      <p className="mt-2 text-gray-600">
        How can I help you today?
      </p>

      <div className="mt-8 flex flex-col gap-4">

  <div className="max-w-xl rounded-2xl bg-gray-100 p-4">
    <p>
      Welcome back. I'm ready whenever you need help.
    </p>
  </div>

  {messages.map((msg, index) => (
  <div
    key={index}
    className={
      msg.sender === "user"
        ? "ml-auto max-w-xl rounded-2xl bg-blue-500 p-4 text-white"
        : "mr-auto max-w-xl rounded-2xl bg-gray-200 p-4"
    }
  >
    {msg.image && (
  <img
    src={URL.createObjectURL(msg.image)}
    alt="Uploaded"
    className="mb-2 max-w-xs rounded-2xl"
  />
)}
    {msg.text}
  </div>
))}

{isLoading && (
  <div className="mr-auto max-w-xl rounded-2xl bg-gray-200 p-4">
    Thinking...
  </div>
)}

</div>

<div className="mt-8 rounded-2xl border p-3">
  {image && (
  <img
    src={URL.createObjectURL(image)}
    alt="Selected"
    className="max-w-xs rounded-2xl"
  />
)}
     <div className="mt-8 flex items-center gap-3 rounded-2xl">
  <button className="text-2xl">📎</button>
  <input
  ref={fileInputRef}
  type="file"
  accept="image/*"
  className="hidden"
  onChange={(e) => {
    if (e.target.files && e.target.files[0]) {
      setImage(e.target.files[0]);
    }
  }}
/>

  <input
  type="text"
  placeholder="Ask me anything..."
  value={message}
  onChange={(e) => setMessage(e.target.value)}
  onKeyDown={(e) => {
  if (e.key === "Enter") {
    sendMessage();
  }
}}
  className="flex-1 text-lg outline-none"
/>
<button
  className="text-2xl"
  onClick={() => fileInputRef.current?.click()}
>
  📷
</button>
  <button className="text-2xl">🎤</button>

  <button
  onClick={sendMessage}
  className="rounded-xl bg-black px-5 py-2 text-white"
>
  Send
</button>
</div>
</div>

    </main>
  );
}