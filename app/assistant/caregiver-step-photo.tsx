'use client';
import { useEffect, useState } from 'react';
import type { SaveEnvelope } from '@/lib/explore-saved';

/**
 * Lesson photos: the parent's own reference photo for this step (ticked "Use in lessons" by
 * the caregiver), shown above the lesson's example image. Matches are fetched once per lesson
 * and kept briefly, so unticking or deleting a photo takes effect within a couple of minutes.
 * Any failure shows nothing; the lesson image is always still there.
 */
type Match = { step: number; photoId: string; name: string };
type Photo = { dataUrl: string; name: string };
const TTL = 120_000;
const matchCache = new Map<string, { at: number; value: Promise<Match[]> }>();
const photoCache = new Map<string, { at: number; value: Promise<Photo | null> }>();

function cached<T>(cache: Map<string, { at: number; value: Promise<T> }>, key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  const value = load();
  cache.set(key, { at: Date.now(), value });
  return value;
}
function loadMatches(envelope: SaveEnvelope | undefined, language: string): Promise<Match[]> {
  const key = envelope ? envelope.snapshot.id : `built-in-google-maps:${language}`;
  return cached(matchCache, key, () => fetch('/api/companion/explore/photo-matches', {
    method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(envelope ? { envelope } : { builtIn: 'google-maps' }),
  }).then(async response => {
    if (!response.ok) throw new Error();
    const data = await response.json() as { matches?: Match[] };
    const matches = Array.isArray(data.matches) ? data.matches : [];
    // Start loading the matched photos now, so each is ready when the parent reaches its step.
    for (const id of new Set(matches.map(match => match.photoId))) void loadPhoto(id);
    return matches;
  }).catch(() => { matchCache.delete(key); return []; }));
}
function loadPhoto(id: string): Promise<Photo | null> {
  return cached(photoCache, id, () => fetch(`/api/companion/explore/photo/${encodeURIComponent(id)}`, { credentials: 'same-origin', cache: 'no-store' })
    .then(async response => {
      if (!response.ok) return null;
      const photo = (await response.json() as { photo?: Photo }).photo;
      return photo && typeof photo.dataUrl === 'string' && photo.dataUrl.startsWith('data:image/') ? photo : null;
    }).catch(() => { photoCache.delete(id); return null; }));
}

export default function CaregiverStepPhoto({ envelope, step, language }: { envelope?: SaveEnvelope; step: number; language: 'en' | 'my' }) {
  const [shown, setShown] = useState<(Photo & { step: number }) | null>(null);
  useEffect(() => {
    let live = true;
    void loadMatches(envelope, language).then(matches => {
      const match = matches.find(item => item.step === step);
      return match ? loadPhoto(match.photoId) : null;
    }).then(photo => { if (live) setShown(photo ? { ...photo, step } : null); });
    return () => { live = false; };
  }, [envelope, step, language]);
  if (!shown || shown.step !== step) return null;
  const my = language === 'my';
  return <figure className="explore-visual caregiver-step-photo">
    <div className="explore-visual-frame">
      {/* Display-sized copy made by our server from the caregiver's own photo. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={shown.dataUrl} alt={shown.name} />
    </div>
    <figcaption><strong>{my ? 'သင့်ဓာတ်ပုံ' : 'Your photo'}: {shown.name}</strong><span className="explore-note">{my ? 'သင့်စောင့်ရှောက်သူက သိမ်းထားပေးသည်' : 'Saved by your caregiver'}</span></figcaption>
  </figure>;
}
