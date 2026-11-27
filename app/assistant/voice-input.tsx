"use client";
import { PermissionHelp } from "@/app/ui/states/permission-help";
import { getLearnerCopy } from "@/lib/learner-copy";
import { useCallback, useEffect, useRef, useState } from "react";
import { Mic } from "lucide-react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
const MAX_BYTES = 2 * 1024 * 1024;

export default function VoiceInput({ onTranscript, disabled, label, language }: { language?: string | null; onTranscript: (text: string) => void; disabled: boolean; label?: string }) {
  const isBurmese = language ? getLearnerCopy(language).lang === "my" : false;
  const t = (text: string) => isBurmese ? (voiceBurmese[text] || "အသံကို မရယူနိုင်ပါ။ မေးခွန်းကို ရိုက်ထည့်ပါ။") : text;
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
  return <VStack gap={2} hAlign="start" data-voice-input>
    <Button size="lg" data-voice-record icon={<Icon icon={Mic} />} label={label || "Record a voice message"} isIconOnly={!label} isDisabled={disabled || status !== 'idle'} onClick={() => void start()} />
    {status !== 'idle' && <VStack gap={2} data-voice-status>
      <Text role="status">{status === 'recording' ? isBurmese ? `အသံဖမ်းနေသည် · ${seconds}s / 60s` : `Recording · ${seconds}s / 60s` : status === 'starting' ? t('Opening microphone…') : t('Transcribing…')}</Text>
      <HStack gap={2}>
        {status === 'recording' && <Button size="lg" variant="primary" label={t("Stop")} onClick={() => { if (recorder.current?.state === "recording") recorder.current.stop(); }} />}
        <Button size="lg" label={t("Cancel")} onClick={cancel} />
      </HStack>
    </VStack>}
    {error && <Banner role="alert" status="error" title={t(error)} collapsible={false} data-voice-error />}
    {error.startsWith("Microphone permission was denied") && <PermissionHelp kind="microphone" language={isBurmese ? "my" : "en"} />}
  </VStack>;
}

const voiceBurmese: Record<string, string> = {
  "Opening microphone…": "မိုက်ခရိုဖုန်းကို ဖွင့်နေပါသည်…", "Transcribing…": "အသံကို စာသားပြောင်းနေပါသည်…", "Stop": "ရပ်မယ်", "Cancel": "မလုပ်တော့ပါ",
  "Microphone permission was denied. Allow microphone access in Safari settings, or type your message.": "မိုက်ခရိုဖုန်းခွင့်ပြုချက် မရပါ။ Safari ဆက်တင်တွင် ခွင့်ပြုပါ သို့မဟုတ် မေးခွန်းကို ရိုက်ထည့်ပါ။",
  "Voice recording is unavailable here. Please use Safari over HTTPS or type your message.": "ဤနေရာတွင် အသံဖမ်း၍ မရပါ။ HTTPS ဖြင့် Safari ကို သုံးပါ သို့မဟုတ် မေးခွန်းကို ရိုက်ထည့်ပါ။",
  "Recording is too large. Please try a shorter message.": "အသံဖိုင် ကြီးလွန်းပါသည်။ တိုတိုပြော၍ ပြန်ကြိုးစားပါ။",
  "No speech was found. Please try again.": "ပြောသံ မတွေ့ပါ။ ပြန်ကြိုးစားပါ။",
  "You’ve reached today’s voice input limit. You can still type a message.": "ယနေ့အတွက် အသံအသုံးပြုခွင့် ကုန်ပါပြီ။ မေးခွန်းကို ရိုက်ထည့်နိုင်ပါသည်။",
};
