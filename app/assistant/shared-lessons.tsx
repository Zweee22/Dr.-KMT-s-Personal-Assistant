"use client";

import { useEffect, useState } from "react";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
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
  return <section aria-labelledby="shared-lessons-heading"><VStack gap={3}>
    <Heading level={3} accessibilityLevel={3} id="shared-lessons-heading">{my ? "မျှဝေထားသော သင်ခန်းစာများ" : "Shared lessons"}</Heading>
    {failed && <Text role="status">{my ? "မျှဝေထားသော သင်ခန်းစာများကို ဖွင့်၍ မရပါ။" : "Shared lessons could not load. Try reopening Explore."}</Text>}
    <List listStyle="none">{lessons.map(lesson => <ListItem key={lesson.id} label={lesson.title} isDisabled={busy}
      onClick={() => onOpen(lesson.id, lesson.title)} />)}</List>
  </VStack></section>;
}
