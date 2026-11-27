"use client";
import { useState } from "react";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Lightbox } from "@astryxdesign/core/Lightbox";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { LearningCardPreview } from "@/lib/learning-cards";
import { getLearnerCopy } from "@/lib/learner-copy";

/** A card picture that opens full size in a lightbox (zoomable, closes on Escape or a tap outside). */
export default function CardImageViewer({ card, language }: { card: LearningCardPreview; language?: string | null }) {
  const { labels } = getLearnerCopy(language);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  return <>
    <ClickableCard label={`${labels.enlarge}: ${card.name}`} padding={2} onClick={() => setOpen(true)}>
      <VStack gap={2}>
        {failed ? <Text role="status">{labels.unavailable}</Text> : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={card.url} alt={card.name} width={card.width} height={card.height} loading="lazy" className="block h-auto w-full" onError={() => setFailed(true)} />
        )}
        <Text weight="semibold" color="accent" justify="center">{labels.enlarge}</Text>
      </VStack>
    </ClickableCard>
    {!failed && <Lightbox isOpen={open} onOpenChange={setOpen} hasZoom media={{ src: card.url, alt: card.name }} />}
  </>;
}
