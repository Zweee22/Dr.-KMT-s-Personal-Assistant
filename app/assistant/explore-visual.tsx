"use client";
import type { LessonMedia } from "@/lib/explore";
import { useState } from "react";
import { AspectRatio } from "@astryxdesign/core/AspectRatio";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { getExploreVisual } from "@/lib/explore-visuals";
import { getLearnerCopy } from "@/lib/learner-copy";
import { getExploreCopy } from "@/lib/explore-copy";

export default function ExploreVisual({ id, language, media, previewLanguage, publicMediaBase }: { previewLanguage?: "en" | "my"; publicMediaBase?: string; media?: LessonMedia; id: string | null | undefined; language?: string | null }) {
  const asset = getExploreVisual(id);
  const { lang } = getLearnerCopy(language), c = getExploreCopy(language);
  const [failed, setFailed] = useState(false);
  if (!asset && !media) return null;
  const description = asset?.description[lang === "my" ? "my" : "en"];
  if (failed) return <Text role="status" color="secondary">{c.imageUnavailable}</Text>;
  if (media) return <VStack gap={2} as="figure" data-explore-visual="example-screen">
    <AspectRatio ratio={media.width / media.height} fit="contain">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={publicMediaBase ? `${publicMediaBase}/${media.key}` : `/api/companion/explore/media/${media.key}${previewLanguage ? `?previewLanguage=${encodeURIComponent(previewLanguage)}` : ""}`} width={media.width} height={media.height} alt={media.alt} onError={() => setFailed(true)} />
    </AspectRatio>
    <figcaption><Text type="supporting" color="secondary">{c.exampleScreen} {media.attribution}</Text></figcaption></VStack>;
  if (!asset) return null;
  return <VStack gap={2} as="figure" data-explore-visual={asset.kind}>
    <AspectRatio ratio={asset.width / asset.height} fit="contain">
      {/* Local reviewed SVG/raster files only; no model URLs or injected SVG markup. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={asset.displayPath ?? asset.path} width={asset.width} height={asset.height} alt={description} decoding="async" onError={() => setFailed(true)} />
    </AspectRatio>
    {(asset.category === "interface" || asset.category === "outcome") && <figcaption><Text type="supporting" color="secondary">{c.exampleScreen}</Text></figcaption>}
    {asset.category === "recognition" && asset.kind === "illustration" && asset.caption && <figcaption><Text type="supporting" color="secondary">{asset.caption[lang === "my" ? "my" : "en"]}</Text></figcaption>}
    {asset.kind !== "illustration" && asset.kind !== "example-screen" && <figcaption><Text type="supporting" color="secondary">{asset.attribution}</Text></figcaption>}
  </VStack>;
}
