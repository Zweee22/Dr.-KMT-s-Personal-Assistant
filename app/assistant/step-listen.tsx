"use client";
import { useEffect, useRef, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { getExploreCopy } from "@/lib/explore-copy";
import { getLearnerCopy } from "@/lib/learner-copy";

export function selectStepVoice(voices: SpeechSynthesisVoice[], lang: string, localOnly = false) {
  const matching = voices.filter(voice => {
    if (localOnly && !voice.localService) return false;
    const base = voice.lang.toLowerCase().replace(/_/g, "-").split("-")[0];
    return lang === "my" ? base === "my" || base === "bur" : base === "en";
  });
  return matching.find(voice => voice.localService) ?? matching[0] ?? null;
}

export default function StepListen({ title, instruction, safetyNote = "", language, active, iconOnly = false, localOnly = false }: {
  title: string; instruction: string; safetyNote?: string; language?: string | null; active: boolean; iconOnly?: boolean; localOnly?: boolean;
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
      try { setFeedback(!supported ? c.audioUnavailable : selectStepVoice(synthesis.getVoices(), lang, localOnly) ? "" : lang === "my" ? c.noBurmeseVoice : c.noEnglishVoice); }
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
  }, [active, lang, localOnly, title, instruction, safetyNote, c.audioUnavailable, c.noBurmeseVoice, c.noEnglishVoice]);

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
      const voice = selectStepVoice(synthesis.getVoices(), lang, localOnly);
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
  const label = playing ? c.stopAudio : c.listen;
  return <VStack gap={2} hAlign="start">
    <Button size="lg" icon={<Icon icon={playing ? Square : Volume2} />} label={label} isIconOnly={iconOnly} isDisabled={!active} aria-pressed={playing} onClick={listen} />
    {feedback && <Text role="status" type="supporting" color="secondary">{feedback}</Text>}
  </VStack>;
}
