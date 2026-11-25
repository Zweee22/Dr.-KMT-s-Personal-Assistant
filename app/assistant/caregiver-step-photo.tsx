'use client';
import { useEffect, useState } from 'react';
import { AspectRatio } from '@astryxdesign/core/AspectRatio';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import type { SaveEnvelope } from '@/lib/explore-saved';

/**
 * Lesson photos: the parent's own reference photo for this step (ticked "Use in lessons" by
 * the caregiver), shown above the lesson's example image. Matches are fetched once per lesson
 * and kept briefly; the image itself is a normal browser-cached file that the server re-checks
 * on every view (unchanged photos cost a tiny "not modified" reply). Any failure shows nothing;
 * the lesson image is always still there.
 */
type Match = { step: number; photoId: string; name: string };
const TTL = 120_000;
const matchCache = new Map<string, { at: number; value: Promise<Match[]> }>();
const photoUrl = (id: string) => `/api/companion/explore/photo/${encodeURIComponent(id)}`;

function loadMatches(envelope: SaveEnvelope | undefined, language: string): Promise<Match[]> {
  const key = envelope ? envelope.snapshot.id : `built-in-google-maps:${language}`;
  const hit = matchCache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  const value = fetch('/api/companion/explore/photo-matches', {
    method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(envelope ? { envelope } : { builtIn: 'google-maps' }),
  }).then(async response => {
    if (!response.ok) throw new Error();
    const data = await response.json() as { matches?: Match[] };
    const matches = Array.isArray(data.matches) ? data.matches : [];
    // Warm the browser cache now, so each photo is ready when the parent reaches its step.
    for (const id of new Set(matches.map(match => match.photoId))) { const image = new Image(); image.decoding = 'async'; image.src = photoUrl(id); }
    return matches;
  }).catch(() => { matchCache.delete(key); return []; });
  matchCache.set(key, { at: Date.now(), value });
  return value;
}

export default function CaregiverStepPhoto({ envelope, step, language }: { envelope?: SaveEnvelope; step: number; language: 'en' | 'my' }) {
  const [match, setMatch] = useState<(Match & { forStep: number }) | null>(null);
  // Per photo id, so the same photo on consecutive steps stays visible without reloading.
  const [loaded, setLoaded] = useState<Record<string, 'shown' | 'failed'>>({});
  useEffect(() => {
    let live = true;
    void loadMatches(envelope, language).then(matches => {
      const found = matches.find(item => item.step === step);
      if (live) setMatch(found ? { ...found, forStep: step } : null);
    });
    return () => { live = false; };
  }, [envelope, step, language]);
  const state = match ? loaded[match.photoId] : undefined;
  if (!match || match.forStep !== step || state === 'failed') return null;
  const my = language === 'my';
  return <figure data-state={state ?? 'loading'} hidden={state !== 'shown'}><VStack gap={2}>
    <AspectRatio ratio={4 / 3} fit="contain">
      {/* Display-sized copy made by our server from the caregiver's own photo. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={match.photoId} src={photoUrl(match.photoId)} alt={match.name} decoding="async" onLoad={() => setLoaded(current => ({ ...current, [match.photoId]: 'shown' }))} onError={() => setLoaded(current => ({ ...current, [match.photoId]: 'failed' }))} />
    </AspectRatio>
    <figcaption><VStack gap={1}><Text weight="bold">{my ? 'သင့်ဓာတ်ပုံ' : 'Your photo'}: {match.name}</Text><Text type="supporting" color="secondary">{my ? 'သင့်စောင့်ရှောက်သူက သိမ်းထားပေးသည်' : 'Saved by your caregiver'}</Text></VStack></figcaption>
  </VStack></figure>;
}
