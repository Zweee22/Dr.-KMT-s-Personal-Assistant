"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AdaptiveExplore from "@/app/assistant/explore-adaptive";
import type { ExploreResult } from "@/lib/explore";
import { Notice, TextField } from "@/app/ui/portal/kit";
import { LinkGlyph } from "@/app/ui/portal/line-art";

/** Lesson actions (copy link, plus any caregiver action passed as children) above the shared lesson player. */
export default function PublicLessonViewer({ language, lessonId, lesson, children }: {
  language: "en" | "my"; lessonId: string; lesson: ExploreResult; children?: React.ReactNode;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [manualLink, setManualLink] = useState("");
  const path = `/learn/${language}/${lessonId}`;
  const burmese = language === "my";
  async function copyLink() {
    const url = new URL(path, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setManualLink("");
      setCopied(true);
    } catch { setManualLink(url); setCopied(false); }
  }
  return <>
    <div className="pt-stack">
      <div className="pt-row">
        <button type="button" className="pt-btn is-soft" onClick={() => void copyLink()} lang={language}>
          <LinkGlyph />{burmese ? "လင့်ခ် ကူးယူရန်" : "Copy lesson link"}
        </button>
        {children}
      </div>
      {copied && <Notice tone="ok" title={burmese ? "လင့်ခ် ကူးယူပြီးပါပြီ။" : "Lesson link copied."} />}
      {manualLink && <TextField label={burmese ? "သင်ခန်းစာ လင့်ခ်" : "Lesson link"} readOnly value={manualLink}
        hint={burmese ? undefined : "Select the link and copy it."} />}
    </div>
    <section className="pt-panel pt-lesson" aria-label={burmese ? "သင်ခန်းစာ" : "Lesson"}>
      <AdaptiveExplore scope={path} language={language} active lesson={lesson} publicMediaBase={`/api${path}/media`}
        onExit={() => router.push("/learn")} />
    </section>
  </>;
}
