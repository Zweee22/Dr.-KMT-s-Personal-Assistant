"use client";
import { useRef, useState } from "react";
import type { LearningCardPreview } from "@/lib/learning-cards";
import { getLearnerCopy } from "@/lib/learner-copy";

export default function CardImageViewer({ card, language }: { card: LearningCardPreview; language?: string | null }) {
  const { labels } = getLearnerCopy(language);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [failed, setFailed] = useState(false);
  function close() { dialog.current?.close(); opener.current?.focus(); }
  return <div className="learning-card-image">
    <button type="button" ref={opener} className="learning-enlarge" aria-label={`${labels.enlarge}: ${card.name}`} onClick={() => dialog.current?.showModal()}>
      {failed ? <span role="status">{labels.unavailable}</span> : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={card.url} alt={card.name} width={card.width} height={card.height} loading="lazy" onError={() => setFailed(true)} />
      )}
      <span>{labels.enlarge}</span>
    </button>
    <dialog ref={dialog} className="learning-card-dialog" aria-label={`${labels.enlarge}: ${card.name}`} onCancel={event => { event.preventDefault(); close(); }}>
      <div className="learning-dialog-bar"><p>{card.name}</p><button type="button" autoFocus onClick={close}>{labels.close}</button></div>
      {failed ? <p>{labels.unavailable}</p> : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={card.url} alt={card.name} width={card.width} height={card.height} onError={() => setFailed(true)} />
      )}
    </dialog>
  </div>;
}
