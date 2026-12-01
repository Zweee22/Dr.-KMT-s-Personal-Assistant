"use client";

import { useState } from "react";
import CardImageViewer from "./card-image-viewer";
import type { LearningCardPreview as CardPreview } from "@/lib/learning-cards";

export default function LearningCardPreview({ card, inlineViewer = false, language }: { card: CardPreview; inlineViewer?: boolean; language?: string | null }) {
  const [imageFailed, setImageFailed] = useState(false);
  if (inlineViewer) return <figure className="pt-card-figure" data-learning-card={card.id}><figcaption className="pt-tile-title">{card.name}</figcaption><CardImageViewer card={card} language={language} /></figure>;
  return (
    <figure className="pt-card-figure" data-learning-card={card.id}>
      <figcaption className="pt-tile-title">{card.name}</figcaption>
      <a className="pt-card-open" href={card.url} target="_blank" rel="noopener noreferrer" aria-label={`Open full-size card: ${card.name}`}>
        {imageFailed ? (
          <span className="pt-meta" role="status">Card preview unavailable. Try opening the full-size card.</span>
        ) : (
          // These versioned PDF renders are already compressed; width/height reserve the 1000 x 1400 box while lazy images load.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={card.url} alt={`Printed educational card: ${card.name}`} width={card.width} height={card.height} loading="lazy" decoding="async" onError={() => setImageFailed(true)} />
        )}
        <span className="pt-card-open-label">Open full-size card</span>
      </a>
    </figure>
  );
}
