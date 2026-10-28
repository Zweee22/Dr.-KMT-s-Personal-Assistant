"use client";
import { useCallback, useEffect, useRef, useState } from "react";
const MAX_BYTES = 2 * 1024 * 1024;

export default function VoiceInput({ onTranscript, disabled, label }: { onTranscript: (text: string) => void; disabled: boolean; label?: string }) {
  const [status, setStatus] = useState<"idle" | "starting" | "recording" | "transcribing">("idle");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const abort = useRef<AbortController | null>(null);
  const cancelled = useRef(false);
  const generation = useRef(0);
  const active = useRef(false);
  const mounted = useRef(true);

  const release = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
  }, []);
  const cancel = useCallback(() => {
    generation.current++;
    cancelled.current = true;
    abort.current?.abort();
    if (recorder.current?.state === "recording") recorder.current.stop();
    recorder.current = null;
    abort.current = null;
    release(); chunks.current = []; active.current = false;
    if (mounted.current) setStatus("idle");
  }, [release]);
  useEffect(() => {
    mounted.current = true;
    const interrupted = () => { if (document.hidden && active.current) cancel(); };
    document.addEventListener('visibilitychange', interrupted);
    return () => { mounted.current = false; cancel(); document.removeEventListener('visibilitychange', interrupted); };
  }, [cancel]);

  async function start() {
    if (active.current || disabled) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
      setError("Voice recording is unavailable here. Please use Safari over HTTPS or type your message."); return;
    }
    const mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(type => MediaRecorder.isTypeSupported(type));
    if (!mime) { setError("This browser cannot record a supported audio format. Please type your message."); return; }
    const attempt = ++generation.current;
    active.current = true; cancelled.current = false; chunks.current = [];
    setError(""); setSeconds(0); setStatus("starting");
    try {
      const capture = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (attempt !== generation.current || cancelled.current || !mounted.current) { capture.getTracks().forEach(track => track.stop()); return; }
      stream.current = capture;
      const recording = new MediaRecorder(capture, { mimeType: mime });
      recorder.current = recording;
      let size = 0;
      recording.ondataavailable = event => {
        if (attempt !== generation.current || cancelled.current) return;
        size += event.data.size;
        if (size > MAX_BYTES) { cancel(); setError("Recording is too large. Please try a shorter message."); return; }
        if (event.data.size) chunks.current.push(event.data);
      };
      recording.onerror = () => { if (attempt !== generation.current) return; cancel(); setError("Recording was interrupted. Please try again."); };
      recording.onstop = async () => {
        if (attempt !== generation.current) return;
        release();
        if (attempt !== generation.current || cancelled.current || !mounted.current) return;
        const audio = new Blob(chunks.current, { type: mime });
        chunks.current = []; recorder.current = null;
        if (!audio.size || audio.size > MAX_BYTES) { active.current = false; setStatus("idle"); setError("Could not read your recording. Please try again."); return; }
        setStatus("transcribing");
        const controller = new AbortController(); abort.current = controller;
        try {
          const response = await fetch('/api/companion/transcribe', { method: 'POST', body: audio, headers: { 'Content-Type': mime }, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(40_000)]), cache: 'no-store' });
          if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Voice input is temporarily unavailable. Please type your message.');
          const data = await response.json();
          if (!response.ok || typeof data.text !== 'string' || !data.text.trim()) throw new Error(data.error || 'Could not transcribe your recording. Please try again.');
          if (attempt === generation.current && !cancelled.current && mounted.current) onTranscript(data.text);
        } catch (failure) {
          if (attempt === generation.current && !cancelled.current && mounted.current) setError(failure instanceof Error && failure.name !== "AbortError" && failure.name !== "TimeoutError" ? failure.message : 'Connection failed. Please try again or type your message.');
        } finally {
          if (attempt !== generation.current) return;
          active.current = false; abort.current = null;
          if (attempt === generation.current && !cancelled.current && mounted.current) setStatus('idle');
        }
      };
      recording.start(1000); setStatus("recording");
      const started = Date.now();
      timer.current = setInterval(() => {
        const elapsed = Math.min(60, Math.floor((Date.now() - started) / 1000));
        setSeconds(elapsed);
        if (elapsed >= 60 && recording.state === "recording") recording.stop();
      }, 250);
    } catch (failure) {
      if (attempt !== generation.current) return;
      release(); chunks.current = []; active.current = false;
      if (!mounted.current || cancelled.current) return;
      setStatus("idle");
      setError(failure instanceof DOMException && failure.name === "NotAllowedError"
        ? "Microphone permission was denied. Allow microphone access in Safari settings, or type your message."
        : "Could not start recording. Please check your microphone or type your message.");
    }
  }
  return <div data-voice-input>
    <button type="button" data-voice-record aria-label={label || "Record a voice message"} disabled={disabled || status !== 'idle'} onClick={() => void start()}><svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="9" y="2" width="6" height="13" rx="3" /><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8" /></svg>{label && <span>{label}</span>}</button>
    {status !== 'idle' && <div data-voice-status>
      <p role="status">{status === 'recording' ? `Recording · ${seconds}s / 60s` : status === 'starting' ? 'Opening microphone…' : 'Transcribing…'}</p>
      {status === 'recording' && <button type="button" onClick={() => { if (recorder.current?.state === "recording") recorder.current.stop(); }}>Stop</button>}
      <button type="button" onClick={cancel}>Cancel</button>
    </div>}
    {error && <p role="alert" data-voice-error>{error}</p>}
  </div>;
}
