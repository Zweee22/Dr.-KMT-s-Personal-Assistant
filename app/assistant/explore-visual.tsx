"use client";
import type { LessonMedia } from "@/lib/explore";
import { useState } from "react";
import { getExploreVisual } from "@/lib/explore-visuals";
import { getLearnerCopy } from "@/lib/learner-copy";
import { getExploreCopy } from "@/lib/explore-copy";

export default function ExploreVisual({ id, language, media, previewLanguage, publicMediaBase }: { previewLanguage?: "en" | "my"; publicMediaBase?: string; media?: LessonMedia; id: string | null | undefined; language?: string | null }) {
  const asset = getExploreVisual(id);
  const { lang } = getLearnerCopy(language), c = getExploreCopy(language);
  const [failed, setFailed] = useState(false);
  if (!asset && !media) return null;
  const description = asset?.description[lang === "my" ? "my" : "en"];
  if (failed) return <p className="pt-meta" role="status">{c.imageUnavailable}</p>;
  if (media) return <figure className="pt-figure" data-explore-visual="example-screen">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={publicMediaBase ? `${publicMediaBase}/${media.key}` : `/api/companion/explore/media/${media.key}${previewLanguage ? `?previewLanguage=${encodeURIComponent(previewLanguage)}` : ""}`} width={media.width} height={media.height} alt={media.alt} onError={() => setFailed(true)} />
    <figcaption className="pt-meta">{c.exampleScreen} {media.attribution}</figcaption></figure>;
  if (!asset) return null;
  return <figure className="pt-figure" data-explore-visual={asset.kind}>
      {/* Local reviewed SVG/raster files only; no model URLs or injected SVG markup. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={asset.displayPath ?? asset.path} width={asset.width} height={asset.height} alt={description} decoding="async" onError={() => setFailed(true)} />
    {(asset.category === "interface" || asset.category === "outcome") && <figcaption className="pt-meta">{c.exampleScreen}</figcaption>}
    {asset.category === "recognition" && asset.kind === "illustration" && asset.caption && <figcaption className="pt-meta">{asset.caption[lang === "my" ? "my" : "en"]}</figcaption>}
    {asset.kind !== "illustration" && asset.kind !== "example-screen" && <figcaption className="pt-meta">{asset.attribution}</figcaption>}
  </figure>;
}
