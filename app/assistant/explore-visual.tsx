"use client";
import { useState } from "react";
import { getExploreVisual } from "@/lib/explore-visuals";
import { getLearnerCopy } from "@/lib/learner-copy";
import { getExploreCopy } from "@/lib/explore-copy";

export default function ExploreVisual({ id, language }: { id: string | null | undefined; language?: string | null }) {
  const asset = getExploreVisual(id);
  const { lang } = getLearnerCopy(language), c = getExploreCopy(language);
  const [failed, setFailed] = useState(false);
  if (!asset) return null;
  const description = asset.description[lang === "my" ? "my" : "en"];
  if (failed) return <p className="explore-note" role="status">{c.imageUnavailable}</p>;
  return <figure className={`explore-visual explore-visual-${asset.kind}`}>
    <div className="explore-visual-frame">
    {/* Local reviewed SVG/raster files only; no model URLs or injected SVG markup. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={asset.path} width={asset.width} height={asset.height} alt={description} onError={() => setFailed(true)} />
    </div>
    {(asset.category === "interface" || asset.category === "outcome") && <figcaption className="explore-note">{c.exampleScreen}</figcaption>}
    {asset.category === "recognition" && asset.kind === "illustration" && <figcaption className="explore-note">{c.illustrativeIcon}</figcaption>}
    {asset.kind !== "illustration" && asset.kind !== "example-screen" && <figcaption className="explore-note">{asset.attribution}</figcaption>}
  </figure>;
}
