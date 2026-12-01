"use client";
import { useState } from "react";
import type { LearningCardPreview } from "@/lib/learning-cards";
import { getLearnerCopy } from "@/lib/learner-copy";

/** A card picture that opens full size (tap the picture to zoom; closes with Close, Escape or a tap outside). */
export default function CardImageViewer({ card, language }: { card: LearningCardPreview; language?: string | null }) {
  const { labels } = getLearnerCopy(language);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(false);
  const close = () => { setOpen(false); setZoom(false); };
  return <>
    <button type="button" className="pt-card-open" aria-label={`${labels.enlarge}: ${card.name}`} onClick={() => setOpen(true)} data-card-open>
      {failed ? <span className="pt-meta" role="status">{labels.unavailable}</span> : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={card.url} alt={card.name} width={card.width} height={card.height} loading="lazy" onError={() => setFailed(true)} />
      )}
      <span className="pt-card-open-label">{labels.enlarge}</span>
    </button>
    {!failed && open && <div className="pt-lightbox" role="dialog" aria-modal="true" tabIndex={-1} aria-label={card.name} data-card-lightbox
      onKeyDown={event => { if (event.key === "Escape") { event.stopPropagation(); close(); } }}
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <button type="button" className="pt-btn is-light pt-lightbox-close" autoFocus onClick={close}>Close</button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={zoom ? "is-zoomed" : undefined} src={card.url} alt={card.name} width={card.width} height={card.height} onClick={() => setZoom(value => !value)} />
    </div>}
  </>;
}
