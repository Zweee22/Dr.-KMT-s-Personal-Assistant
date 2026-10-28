"use client";

import { useState } from "react";
import CardImageViewer from "./card-image-viewer";
import type { LearningCardPreview as CardPreview } from "@/lib/learning-cards";

export default function LearningCardPreview({ card, inlineViewer = false, language }: { card: CardPreview; inlineViewer?: boolean; language?: string | null }) {
  const [imageFailed, setImageFailed] = useState(false);
  if (inlineViewer) return <figure data-learning-card={card.id} className="mb-3 whitespace-normal"><figcaption className="mb-2 font-medium">{card.name}</figcaption><CardImageViewer card={card} language={language} /></figure>;
  return (
    <figure data-learning-card={card.id} className="mb-3 whitespace-normal">
      <figcaption className="mb-2 font-medium">{card.name}</figcaption>
      <a
        href={card.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open full-size card: ${card.name}`}
        className="block w-full max-w-xs rounded-xl text-blue-800 underline focus-visible:outline-2 focus-visible:outline-offset-4"
      >
        <div style={{ aspectRatio: `${card.width} / ${card.height}` }} className="overflow-hidden rounded-xl border border-gray-300 bg-white">
          {imageFailed ? (
            <p role="status" className="p-4 text-gray-700">Card preview unavailable. Try opening the full-size card.</p>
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
              className="block h-auto w-full"
            />
          )}
        </div>
        <span className="mt-2 block py-2">Open full-size card</span>
      </a>
    </figure>
  );
}
