"use client";
import { useEffect, useRef, useState } from "react";
import { getExploreCopy } from "@/lib/explore-copy";
import { getLearnerCopy } from "@/lib/learner-copy";

export function selectStepVoice(voices: SpeechSynthesisVoice[], lang: string) {
  const matching = voices.filter(voice => {
    const base = voice.lang.toLowerCase().replace(/_/g, "-").split("-")[0];
    return lang === "my" ? base === "my" || base === "bur" : base === "en";
  });
  return matching.find(voice => voice.localService) ?? matching[0] ?? null;
}

export default function StepListen({ title, instruction, safetyNote = "", language, active, iconOnly = false }: {
  title: string; instruction: string; safetyNote?: string; language?: string | null; active: boolean; iconOnly?: boolean;
}) {
  const c = getExploreCopy(language);
  const lang = /[\u1000-\u109f]/.test(title + instruction + safetyNote) ? "my" : getLearnerCopy(language).lang;
  const [playing, setPlaying] = useState(false);
  const [feedback, setFeedback] = useState("");
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const attempt = useRef(0);
  const watchdog = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let mounted = true;
    const synthesis = window.speechSynthesis;
    const available = () => {
      if (!mounted || !active) return;
      const supported = !!synthesis && typeof window.SpeechSynthesisUtterance === "function";
      try { setFeedback(!supported ? c.audioUnavailable : selectStepVoice(synthesis.getVoices(), lang) ? "" : lang === "my" ? c.noBurmeseVoice : c.noEnglishVoice); }
      catch { setFeedback(c.audioUnavailable); }
    };
    queueMicrotask(available);
    synthesis?.addEventListener?.("voiceschanged", available);
    const stop = () => {
      attempt.current++;
      if (watchdog.current) clearTimeout(watchdog.current);
      if (utterance.current) { utterance.current = null; synthesis?.cancel(); }
    };
    const hidden = () => { if (document.hidden) { stop(); if (mounted) setPlaying(false); } };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      mounted = false; stop();
      synthesis?.removeEventListener?.("voiceschanged", available);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [active, lang, title, instruction, safetyNote, c.audioUnavailable, c.noBurmeseVoice, c.noEnglishVoice]);

  function stop() {
    attempt.current++;
    if (watchdog.current) clearTimeout(watchdog.current);
    if (utterance.current) { utterance.current = null; window.speechSynthesis?.cancel(); }
    setPlaying(false); setFeedback("");
  }
  function listen() {
    if (!active) return;
    if (playing || utterance.current) { stop(); return; }
    const synthesis = window.speechSynthesis;
    if (!synthesis || typeof window.SpeechSynthesisUtterance !== "function") { setFeedback(c.audioUnavailable); return; }
    try {
      const voice = selectStepVoice(synthesis.getVoices(), lang);
      if (!voice) { setFeedback(lang === "my" ? c.noBurmeseVoice : c.noEnglishVoice); return; }
      const current = ++attempt.current;
      const speech = new window.SpeechSynthesisUtterance([title, instruction, safetyNote].filter(Boolean).map(text => /[.!?။]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`).join(" "));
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
  return <div className="explore-listen">
    <button type="button" className={`explore-secondary${iconOnly ? " explore-listen-icon" : ""}`} aria-label={iconOnly ? playing ? c.stopAudio : c.listen : undefined} title={iconOnly ? playing ? c.stopAudio : c.listen : undefined} onClick={listen} disabled={!active} aria-pressed={playing}>
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">{playing ? <path d="M6 6h12v12H6z" /> : <><path d="M3 9h4l5-4v14l-5-4H3z" /><path d="M16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14" /></>}</svg>
      {!iconOnly && (playing ? c.stopAudio : c.listen)}
    </button>
    {feedback && <p role="status" className="explore-note">{feedback}</p>}
  </div>;
}
