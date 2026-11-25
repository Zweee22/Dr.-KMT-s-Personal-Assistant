"use client";

import { useState } from "react";
import { AspectRatio } from "@astryxdesign/core/AspectRatio";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import CardImageViewer from "./card-image-viewer";
import type { LearningCardPreview as CardPreview } from "@/lib/learning-cards";

export default function LearningCardPreview({ card, inlineViewer = false, language }: { card: CardPreview; inlineViewer?: boolean; language?: string | null }) {
  const [imageFailed, setImageFailed] = useState(false);
  if (inlineViewer) return <VStack gap={2} as="figure" data-learning-card={card.id}><Text as="p" weight="semibold">{card.name}</Text><CardImageViewer card={card} language={language} /></VStack>;
  return (
    <VStack gap={2} as="figure" data-learning-card={card.id}>
      <Text as="p" weight="semibold">{card.name}</Text>
      <Link href={card.url} target="_blank" rel="noopener noreferrer" label={`Open full-size card: ${card.name}`}>
        <VStack gap={2}>
          <AspectRatio ratio={card.width / card.height} fit="contain">
            {imageFailed ? (
              <Text role="status" color="secondary">Card preview unavailable. Try opening the full-size card.</Text>
            ) : (
              // These versioned PDF renders are already compressed; reserve their
              // dimensions to keep history stable as lazy images load.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={card.url}
                alt={`Printed educational card: ${card.name}`}
                width={card.width}
                height={card.height}
                loading="lazy"
                decoding="async"
                onError={() => setImageFailed(true)}
              />
            )}
          </AspectRatio>
          <Text>Open full-size card</Text>
        </VStack>
      </Link>
    </VStack>
  );
}
