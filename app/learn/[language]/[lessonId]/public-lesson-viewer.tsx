"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import AdaptiveExplore from "@/app/assistant/explore-adaptive";
import type { ExploreResult } from "@/lib/explore";

export default function PublicLessonViewer({ language, lessonId, lesson }: {
  language: "en" | "my"; lessonId: string; lesson: ExploreResult;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [manualLink, setManualLink] = useState("");
  const path = `/learn/${language}/${lessonId}`;
  async function copyLink() {
    const url = new URL(path, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setManualLink("");
      setCopied(true);
    } catch { setManualLink(url); setCopied(false); }
  }
  return <VStack gap={3}>
    <Button label={language === "my" ? "လင့်ခ် ကူးယူရန်" : "Copy lesson link"} onClick={() => void copyLink()} />
    {copied && <Text role="status">{language === "my" ? "လင့်ခ် ကူးယူပြီးပါပြီ။" : "Lesson link copied."}</Text>}
    {manualLink && <TextInput label={language === "my" ? "သင်ခန်းစာ လင့်ခ်" : "Lesson link"} isReadOnly value={manualLink} />}
    <AdaptiveExplore scope={path} language={language} active lesson={lesson} publicMediaBase={`/api${path}/media`}
      onExit={() => router.push("/learn")} />
  </VStack>;
}
