"use client";
import type { LessonMedia } from "@/lib/explore";
import { useState } from "react";
import { getExploreVisual } from "@/lib/explore-visuals";
import { getLearnerCopy } from "@/lib/learner-copy";
import { getExploreCopy } from "@/lib/explore-copy";

export default function ExploreVisual({ id, language, media }: { media?: LessonMedia; id: string | null | undefined; language?: string | null }) {
  const asset = getExploreVisual(id);
  const { lang } = getLearnerCopy(language), c = getExploreCopy(language);
  const [failed, setFailed] = useState(false);
  if (!asset && !media) return null;
  const description = asset?.description[lang === "my" ? "my" : "en"];
  if (failed) return <p className="explore-note" role="status">{c.imageUnavailable}</p>;
  if (media) return <figure className="explore-visual explore-visual-example-screen"><div className="explore-visual-frame">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={`/api/companion/explore/media/${media.key}`} width={media.width} height={media.height} alt={media.alt} onError={() => setFailed(true)} />
    </div><figcaption className="explore-note">{c.exampleScreen} {media.attribution}</figcaption></figure>;
  if (!asset) return null;
  return <figure className={`explore-visual explore-visual-${asset.kind}`}>
    <div className="explore-visual-frame">
    {/* Local reviewed SVG/raster files only; no model URLs or injected SVG markup. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={asset.displayPath ?? asset.path} width={asset.width} height={asset.height} alt={description} decoding="async" onError={() => setFailed(true)} />
    </div>
    {(asset.category === "interface" || asset.category === "outcome") && <figcaption className="explore-note">{c.exampleScreen}</figcaption>}
    {asset.category === "recognition" && asset.kind === "illustration" && asset.caption && <figcaption className="explore-note">{asset.caption[lang === "my" ? "my" : "en"]}</figcaption>}
    {asset.kind !== "illustration" && asset.kind !== "example-screen" && <figcaption className="explore-note">{asset.attribution}</figcaption>}
  </figure>;
}
