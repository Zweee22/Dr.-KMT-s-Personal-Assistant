'use client';
import { useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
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
  return <VStack gap={3}>
    <Text role="status">{c.loading}{slow ? ` ${c.slow}` : ''}</Text>
    <ProgressBar label={c.loading} isLabelHidden value={Math.min(95, (elapsed / USUAL_SECONDS) * 90)} />
    <Text aria-hidden="true" type="supporting" color="secondary">{elapsed} {c.seconds} · {c.usually}</Text>
    <HStack gap={2} wrap="wrap">
      {slow && <Button variant="primary" size="lg" label={c.readyMade} onClick={onReadyMade} />}
      <Button size="lg" label={c.cancel} onClick={onCancel} />
    </HStack>
  </VStack>;
}
