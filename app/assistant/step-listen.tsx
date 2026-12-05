"use client";
import { useEffect, useRef, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import { getExploreCopy } from "@/lib/explore-copy";
import { getLearnerCopy } from "@/lib/learner-copy";
import { normalizeSpeechText } from "@/lib/lesson-voice";

type CloudClip = { audio?: HTMLAudioElement; abort?: AbortController; url?: string };
function releaseClip(clip: { current: CloudClip }) {
  const { audio, abort, url } = clip.current; clip.current = {};
  abort?.abort();
  if (audio) { audio.onended = audio.onerror = null; audio.pause(); }
  if (url) URL.revokeObjectURL(url);
}

export function selectStepVoice(voices: SpeechSynthesisVoice[], lang: string, localOnly = false) {
  const matching = voices.filter(voice => {
    if (localOnly && !voice.localService) return false;
    const base = voice.lang.toLowerCase().replace(/_/g, "-").split("-")[0];
    return lang === "my" ? base === "my" || base === "bur" : base === "en";
  });
  return matching.find(voice => voice.localService) ?? matching[0] ?? null;
}

export default function StepListen({ title, instruction, safetyNote = "", language, active, iconOnly = false, localOnly = false, cloudVoice = false }: {
  title: string; instruction: string; safetyNote?: string; language?: string | null; active: boolean; iconOnly?: boolean; localOnly?: boolean; cloudVoice?: boolean;
}) {
  const c = getExploreCopy(language);
  const lang = /[\u1000-\u109f]/.test(title + instruction + safetyNote) ? "my" : getLearnerCopy(language).lang;
  const text = [title, instruction, safetyNote].filter(Boolean).map(text => /[.!?။]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`).join(" ");
  const serverText = cloudVoice && lang === "en" ? normalizeSpeechText(text) : null;
  const [playing, setPlaying] = useState(false);
  const [feedback, setFeedback] = useState("");
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const attempt = useRef(0);
  const watchdog = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clip = useRef<CloudClip>({});

  useEffect(() => {
    let mounted = true;
    const synthesis = window.speechSynthesis;
    const available = () => {
      if (!mounted || !active) return;
      // The AI clip will play, so a missing phone voice is not worth a warning before the tap.
      if (serverText) { setFeedback(""); return; }
      const supported = !!synthesis && typeof window.SpeechSynthesisUtterance === "function";
      try { setFeedback(!supported ? c.audioUnavailable : selectStepVoice(synthesis.getVoices(), lang, localOnly) ? "" : lang === "my" ? c.noBurmeseVoice : c.noEnglishVoice); }
      catch { setFeedback(c.audioUnavailable); }
    };
    queueMicrotask(available);
    synthesis?.addEventListener?.("voiceschanged", available);
    const stop = () => {
      attempt.current++;
      if (watchdog.current) clearTimeout(watchdog.current);
      if (utterance.current) { utterance.current = null; synthesis?.cancel(); }
      releaseClip(clip);
    };
    const hidden = () => { if (document.hidden) { stop(); if (mounted) setPlaying(false); } };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      mounted = false; stop();
      // Props changed while mounted (unkeyed callers): show Listen again, not a stuck Stop.
      setPlaying(false); setFeedback("");
      synthesis?.removeEventListener?.("voiceschanged", available);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [active, lang, localOnly, title, instruction, safetyNote, c.audioUnavailable, c.noBurmeseVoice, c.noEnglishVoice, serverText]);

  function stop() {
    attempt.current++;
    if (watchdog.current) clearTimeout(watchdog.current);
    if (utterance.current) { utterance.current = null; window.speechSynthesis?.cancel(); }
    releaseClip(clip);
    setPlaying(false); setFeedback("");
  }
  function listen() {
    if (!active) return;
    if (playing || utterance.current) { stop(); return; }
    if (serverText) { primeSpeech(); playClip(serverText, text); } else speak(text);
  }
  // iPhone Safari blocks speak() outside a tap; a silent utterance now lets the phone-voice fallback speak after the network.
  function primeSpeech() {
    try {
      if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== "function") return;
      const silent = new window.SpeechSynthesisUtterance(" ");
      silent.volume = 0;
      window.speechSynthesis.speak(silent);
    } catch {}
  }
  async function playClip(serverText: string, text: string) {
    const current = ++attempt.current;
    const abort = new AbortController();
    const audio = new Audio();
    clip.current = { audio, abort };
    // iPhone Safari only allows play() inside the tap, so prime the element before awaiting the network.
    audio.play()?.catch(() => {});
    setPlaying(true); setFeedback(c.audioStarting);
    const fallback = () => { if (current === attempt.current) { releaseClip(clip); speak(text); } };
    const timeout = setTimeout(() => abort.abort(), 10000);
    try {
      const response = await fetch("/api/companion/listen", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: serverText }), signal: abort.signal });
      if (!response.ok) throw new Error("refused");
      const blob = await response.blob();
      if (current !== attempt.current) return;
      clip.current.url = audio.src = URL.createObjectURL(blob);
      audio.onended = () => { if (current === attempt.current) stop(); };
      audio.onerror = fallback;
      await audio.play();
      if (current === attempt.current) setFeedback(c.audioPlaying);
    } catch { fallback(); }
    finally { clearTimeout(timeout); }
  }
  function speak(text: string) {
    const synthesis = window.speechSynthesis;
    if (!synthesis || typeof window.SpeechSynthesisUtterance !== "function") { setPlaying(false); setFeedback(c.audioUnavailable); return; }
    try {
      const voice = selectStepVoice(synthesis.getVoices(), lang, localOnly);
      if (!voice) { setPlaying(false); setFeedback(lang === "my" ? c.noBurmeseVoice : c.noEnglishVoice); return; }
      const current = ++attempt.current;
      const speech = new window.SpeechSynthesisUtterance(text);
      speech.voice = voice; speech.lang = lang === "my" && /^bur/i.test(voice.lang) ? "my-MM" : voice.lang;
      speech.rate = 0.9;
      utterance.current = speech; setPlaying(true); setFeedback(c.audioStarting);
      speech.onstart = () => { if (current === attempt.current) { if (watchdog.current) clearTimeout(watchdog.current); setFeedback(c.audioPlaying); } };
      speech.onend = () => { if (current === attempt.current) { if (watchdog.current) clearTimeout(watchdog.current); utterance.current = null; setPlaying(false); setFeedback(""); } };
      speech.onerror = () => { if (current === attempt.current) { stop(); setFeedback(c.audioUnavailable); } };
      watchdog.current = setTimeout(() => { if (current === attempt.current && utterance.current) { stop(); setFeedback(c.audioUnavailable); } }, 8000);
      synthesis.cancel(); synthesis.speak(speech);
    } catch { stop(); setFeedback(c.audioUnavailable); }
  }
  const label = playing ? c.stopAudio : c.listen;
  const Glyph = playing ? Square : Volume2;
  return <div className="pt-listen">
    <button type="button" className={`pt-btn is-soft${iconOnly ? " is-icon" : ""}`} aria-label={iconOnly ? label : undefined} title={iconOnly ? label : undefined} disabled={!active} aria-pressed={playing} onClick={listen}>
      <Glyph aria-hidden="true" />{iconOnly ? null : label}
    </button>
    {feedback && <p className="pt-meta" role="status">{feedback}</p>}
  </div>;
}
