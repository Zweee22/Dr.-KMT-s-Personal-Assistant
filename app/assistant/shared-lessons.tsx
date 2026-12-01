"use client";

import { useEffect, useState } from "react";
import { HeartGlyph, TopicArt, topicFromTitle } from "@/app/ui/portal/line-art";
import { getLearnerCopy } from "@/lib/learner-copy";

export default function SharedLessons({ language, busy, onOpen }: {
  language?: string | null; busy: boolean; onOpen: (id: string, title: string) => void;
}) {
  const [lessons, setLessons] = useState<{ id: string; title: string }[]>([]);
  const [failed, setFailed] = useState(false);
  const my = getLearnerCopy(language).lang === "my";
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/companion/explore/recommendations", { cache: "no-store", signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (!controller.signal.aborted) setLessons(data.recommendations);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);

  if (!lessons.length && !failed) return null;
  return <section className="pt-stack" aria-labelledby="shared-lessons-heading" data-explore-shared>
    <h3 className="pt-h2" id="shared-lessons-heading">{my ? "မျှဝေထားသော သင်ခန်းစာများ" : "Shared lessons"}</h3>
    {failed && <p className="pt-meta" role="status">{my ? "မျှဝေထားသော သင်ခန်းစာများကို ဖွင့်၍ မရပါ။" : "Shared lessons could not load. Try reopening Explore."}</p>}
    {lessons.length > 0 && <div className="pt-grid is-prints">{lessons.map(lesson => {
      const topic = topicFromTitle(lesson.title);
      return <button key={lesson.id} type="button" className="pt-card is-snapshot pt-print-button" disabled={busy} onClick={() => onOpen(lesson.id, lesson.title)} data-shared-lesson={lesson.id}>
        <span className="pt-pic" data-topic={topic}><TopicArt topic={topic} /></span>
        <span className="pt-tag"><HeartGlyph className="pt-inline" /> {my ? "သင့်အတွက် မျှဝေထားသည်" : "Shared with you"}</span>
        <span className="pt-h3">{lesson.title}</span>
      </button>;
    })}</div>}
  </section>;
}
