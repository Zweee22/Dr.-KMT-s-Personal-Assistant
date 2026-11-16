'use client';
import { useEffect, useState } from 'react';
import { getExploreCopy } from '@/lib/explore-copy';

/**
 * Honest progress while a lesson is written (no invented stages): elapsed seconds against the
 * usual time, a bar that never claims to finish, and — when it runs long — a lighter path
 * (cancel and pick a ready-made lesson). Only the message is announced; the ticking seconds are not.
 */
const USUAL_SECONDS = 20, SLOW_SECONDS = 20;
export default function GenerationProgress({ language, onCancel, onReadyMade }: { language?: string | null; onCancel: () => void; onReadyMade: () => void }) {
  const c = getExploreCopy(language);
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);
  const slow = elapsed >= SLOW_SECONDS;
  return <div className="explore-progress">
    <p role="status">{c.loading}{slow ? ` ${c.slow}` : ''}</p>
    <div className="explore-progress-track" aria-hidden="true"><span style={{ width: `${Math.min(95, (elapsed / USUAL_SECONDS) * 90)}%` }} /></div>
    <p className="explore-note" aria-hidden="true">{elapsed} {c.seconds} · {c.usually}</p>
    <div className="explore-progress-actions">
      {slow && <button type="button" className="explore-primary" onClick={onReadyMade}>{c.readyMade}</button>}
      <button type="button" className="explore-secondary" onClick={onCancel}>{c.cancel}</button>
    </div>
  </div>;
}
