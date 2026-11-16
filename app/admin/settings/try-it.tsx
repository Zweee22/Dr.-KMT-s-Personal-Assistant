"use client";

import { useState } from "react";
import type { AppSettings } from "@/lib/app-settings-schema";

const EXAMPLES = {
  chat: ["How do I make a video call to my granddaughter?", "What medicine should I take for a headache?", "Can you tell my daughter I need help?"],
  help: ["I can't find the search box.", "The screen looks different on my phone.", "What is my Wi-Fi password?"],
};

/** Runs the UNSAVED draft on a fictional sample learner (one AI request) and shows the result. */
export default function TryIt({ settings, assistant }: { settings: AppSettings; assistant: "chat" | "help" }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ reply: string; instructions: string; sample: string } | null>(null);
  const [error, setError] = useState("");

  async function run() {
    if (busy || !message.trim()) return;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/admin/settings/try", {
        method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
        body: JSON.stringify({ settings, assistant, message: message.trim() }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError([body.error ?? "The preview could not be completed.", ...(Array.isArray(body.errors) ? body.errors : [])].join(" "));
        return;
      }
      setResult(body);
    } catch {
      setError("The preview could not be completed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-card" aria-labelledby="try-it-title">
      <h2 id="try-it-title">Try it</h2>
      <p className="cms-hint">
        Test your <strong>unsaved</strong> changes with a fictional learner ({assistant === "chat" ? "“Daw Sample” with sample profile, health and home details" : "the built-in Google Maps lesson, step 3, answered No"}).
        Uses one AI request. Photos and web search are not part of the preview.
      </p>
      <div className="cms-row-actions">
        {EXAMPLES[assistant].map(example => <button key={example} type="button" disabled={busy} onClick={() => setMessage(example)}>{example}</button>)}
      </div>
      <label>
        Sample question
        <textarea rows={3} maxLength={1000} value={message} disabled={busy} onChange={event => setMessage(event.target.value)} />
      </label>
      <div className="cms-row-actions">
        <button type="button" className="admin-primary" disabled={busy || !message.trim()} onClick={() => void run()}>{busy ? "Asking the AI…" : "Try with my changes"}</button>
      </div>
      {error && <p className="admin-alert" data-tone="danger" role="alert">{error}</p>}
      {result && (
        <div role="status">
          <h3>Reply</h3>
          <p className="admin-locked" style={{ fontSize: "1rem" }}>{result.reply}</p>
          <details>
            <summary>Show the exact instructions sent to the AI</summary>
            <pre className="admin-locked">{result.instructions}</pre>
          </details>
        </div>
      )}
    </section>
  );
}
