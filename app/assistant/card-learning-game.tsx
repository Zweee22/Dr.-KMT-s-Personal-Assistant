"use client";
import { useEffect, useRef, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import { VStack } from '@astryxdesign/core/VStack';
import { catalogCards, learningTopics, type CatalogCard } from '@/lib/learning-catalog';
import { gameCopy } from '@/lib/card-game-copy';
import { getLearnerCopy } from '@/lib/learner-copy';
import { gameSuits, newSuitProgress, shuffledRanks, swapCards, isCorrectOrder, readProgress, progressStorageKey, type GameProgress, type GameSuit } from '@/lib/card-game';
import CardImageViewer from './card-image-viewer';
import LearningExplorer from './learning-explorer';
import CompanionBack from './companion-back';
import { Library } from 'lucide-react';

export default function CardLearningGame({ language, learnerId, active = true, onPrepareQuestion }: {
  language?: string | null; learnerId?: string; /** False while another screen is showing (this one stays mounted); then it sets no back arrow. */ active?: boolean; onPrepareQuestion: (card: CatalogCard) => void;
}) {
  const c = gameCopy(language), { labels } = getLearnerCopy(language);
  const [progress, setProgress] = useState<GameProgress>({ version: 1, suits: {} });
  const [ready, setReady] = useState(false), [storageFailed, setStorageFailed] = useState(false);
  const [suit, setSuit] = useState<GameSuit | null>(null), [browser, setBrowser] = useState(false);
  const [finished, setFinished] = useState(false);
  const [moved, setMoved] = useState<number[]>([]);
  const [selected, setSelected] = useState<number | null>(null), [feedback, setFeedback] = useState('');
  const heading = useRef<HTMLHeadingElement>(null), touch = useRef<{ x: number; y: number } | null>(null);
  const storageKey = learnerId ? progressStorageKey(learnerId) : null;
  useEffect(() => {
    let cancelled = false;
    // Defer device-only storage until hydration. No names, messages or credentials are saved.
    Promise.resolve().then(() => {
      if (cancelled) return;
      try { setProgress(readProgress(storageKey ? localStorage.getItem(storageKey) : null)); setStorageFailed(!storageKey); }
      catch { setStorageFailed(true); }
      setReady(true);
    });
    return () => { cancelled = true; };
  }, [storageKey]);
  const focusHeading = () => requestAnimationFrame(() => { heading.current?.focus({ preventScroll: true }); heading.current?.closest("[data-learning-surface]")?.scrollTo({ top: 0 }); });
  function save(next: GameProgress) {
    setProgress(next);
    try { if (storageKey) localStorage.setItem(storageKey, JSON.stringify(next)); else setStorageFailed(true); }
    catch { setStorageFailed(true); }
  }
  const current = suit ? progress.suits[suit] || newSuitProgress() : newSuitProgress();
  function update(patch: Partial<typeof current>) {
    if (suit) save({ version: 1, suits: { ...progress.suits, [suit]: { ...current, ...patch } } });
  }
  function move(delta: number) { update({ position: Math.max(0, Math.min(12, current.position + delta)), flipped: false }); setFeedback(''); }
  function back() { setFinished(false); setSuit(null); setSelected(null); setFeedback(''); focusHeading(); }
  if (browser) return <LearningExplorer active={active} language={language} onPrepareQuestion={onPrepareQuestion} onExit={() => { setBrowser(false); focusHeading(); }} />;
  if (!suit) return <VStack gap={5} as="section" aria-labelledby="explore-title">
    <Heading level={2} id="explore-title" ref={heading} tabIndex={-1} className="max-lg:sr-only">{c.games}</Heading>
    {!ready ? <Text role="status">{c.loading}</Text> : <Grid columns={{ minWidth: 300, max: 2 }} gap={4} data-game-topics>
      {learningTopics.map((topic, i) => <ClickableCard key={topic.suit} label={c.topics[i]} padding={5} height="100%" onClick={() => { setSuit(topic.suit); setFinished(false); setSelected(null); setFeedback(''); save({ version: 1, suits: { ...progress.suits, [topic.suit]: { ...(progress.suits[topic.suit] || newSuitProgress()), stage: 'explore' } } }); focusHeading(); }}>
        <HStack gap={4} vAlign="center" hAlign="between" height="100%">
          <HStack gap={4} vAlign="center"><Heading level={2} aria-hidden="true">{topic.symbol}</Heading><VStack gap={1}><Text type="large" weight="bold">{c.topics[i]}</Text>{progress.suits[topic.suit]?.completed && <HStack><Token label={c.completed} color="green" /></HStack>}</VStack></HStack>
          <Icon icon="chevronRight" color="secondary" />
        </HStack>
      </ClickableCard>)}
      <ClickableCard label={c.browser} padding={5} height="100%" onClick={() => setBrowser(true)}>
        <HStack gap={4} vAlign="center" hAlign="between" height="100%">
          <HStack gap={4} vAlign="center"><Icon icon={Library} size="lg" color="accent" /><Text type="large" weight="bold">{c.browser}</Text></HStack>
          <Icon icon="chevronRight" color="secondary" />
        </HStack>
      </ClickableCard>
    </Grid>}
    <Text role="status" type="supporting" color="secondary">{storageFailed ? c.unavailable : c.saved}</Text>
  </VStack>;
  const topicIndex = gameSuits.indexOf(suit), topic = learningTopics[topicIndex];
  const cards = catalogCards.filter(card => card.suit === suit), card = cards[current.position];
  const preview = { id: card.id, name: `${card.identity} · ${card.name}`, url: card.url, width: card.width, height: card.height };
  return <VStack gap={5} as="section" aria-labelledby="game-title">
    {active && <CompanionBack title={`${topic.symbol} ${c.topics[topicIndex]}`} label={current.stage === 'arrange' ? c.explore : c.backGames} onClick={() => { if (current.stage === 'arrange') { update({ stage: 'explore' }); setFinished(false); setSelected(null); setFeedback(''); focusHeading(); } else back(); }} />}
    <Heading level={2} id="game-title" ref={heading} tabIndex={-1} className="sr-only">{topic.symbol} {c.topics[topicIndex]}</Heading>
    {current.stage === 'explore' && <Text weight="semibold" color="accent">{c.explore}</Text>}
    {current.stage === 'explore' ? <>
      <HStack gap={3} vAlign="center" justify="between"><Button size="lg" isDisabled={current.position === 0} label={c.previous} onClick={() => move(-1)} /><Text aria-live="polite" justify="center">{c.card} {current.position + 1} {c.of} 13 · {card.identity}</Text><Button size="lg" isDisabled={current.position === 12} label={c.next} onClick={() => move(1)} /></HStack>
      <div data-game-card onTouchStart={event => { const t = event.touches[0]; touch.current = { x: t.clientX, y: t.clientY }; }} onTouchEnd={event => {
        const t = event.changedTouches[0], start = touch.current; touch.current = null;
        if (start && Math.abs(t.clientX - start.x) > 60 && Math.abs(t.clientX - start.x) > Math.abs(t.clientY - start.y) * 1.5) move(t.clientX < start.x ? 1 : -1);
      }}>
        <Card padding={5}><VStack gap={4}>
          <Heading level={3}>{card.identity} · <span lang="en">{card.title}</span></Heading>
          <Button size="lg" aria-pressed={current.flipped} label={current.flipped ? c.artwork : c.flip} onClick={() => update({ flipped: !current.flipped })} />
          {current.flipped ? <VStack gap={2}><Heading level={4}>{labels.printed}</Heading><p lang="en">{card.printed_content}</p><Text type="supporting" color="secondary">{labels.printedLanguage}</Text></VStack> : <CardImageViewer key={card.id} card={preview} language={language} />}
        </VStack></Card>
      </div>
      <Button variant="primary" size="lg" width="100%" label={labels.about} onClick={() => onPrepareQuestion(card)} />
      <Text type="supporting" color="secondary">{labels.cardHelp}</Text>
      <Card padding={5} variant="muted"><VStack gap={3}><Text>{c.finalChallenge}</Text><Button variant="primary" size="lg" width="100%" label={c.arrange} onClick={() => { update({ stage: 'arrange', order: current.order.length === 13 && !isCorrectOrder(current.order) ? current.order : shuffledRanks() }); setFinished(false); setMoved([]); setSelected(null); setFeedback(''); focusHeading(); }} /></VStack></Card>
    </> : <>
      {finished && <Banner role="status" status="success" collapsible={false} title={c.success} description={c.completion}><VStack gap={1}><Heading level={4}>{c.levels[topicIndex]}</Heading><Text>{c.coming}</Text></VStack></Banner>}
      {!finished && <VStack gap={1}><Heading level={3}>{c.order}</Heading><Text id="arrange-help" color="secondary">{c.swap}</Text></VStack>}
        <Grid columns={{ minWidth: 96 }} gap={2} data-game-arrangement role={finished ? 'list' : 'group'} aria-describedby={finished ? undefined : 'arrange-help'} aria-label={c.order}>{current.order.map((rank, index) => {
          const item = cards.find(card => card.rank === rank)!;
          const face = <span key={rank} className="block">
            <strong aria-hidden="true">{rank}{topic.symbol}</strong>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.url} alt="" width={item.width} height={item.height} loading="lazy" className="block h-auto w-full" />
          </span>;
          if (finished) return <Card key={index} padding={1}><div role="listitem" aria-label={item.name}>{face}</div></Card>;
          return <Card key={index} padding={1} variant={selected === index ? 'teal' : moved.includes(index) ? 'muted' : 'default'}><button type="button" className="block w-full" aria-pressed={selected === index} aria-label={`${c.position} ${index + 1}: ${item.name}${selected === index ? `, ${c.selected}` : ''}`} onClick={() => {
            if (selected === null) { setSelected(index); setFeedback(''); }
            else if (selected === index) setSelected(null);
            else { update({ order: swapCards(current.order, selected, index) }); setMoved([selected, index]); setSelected(null); setFeedback(c.swapped); }
          }} onKeyDown={event => {
            if (event.key === 'Escape') { setSelected(null); setFeedback(''); }
            const offset = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
            if (offset) { event.preventDefault(); const target = event.currentTarget.parentElement?.parentElement?.children[Math.max(0, Math.min(12, index + offset))]?.querySelector('button') as HTMLButtonElement | null | undefined; target?.focus(); }
          }}>{face}
          </button></Card>;
        })}</Grid>
        {!finished && selected !== null && <Button size="lg" width="100%" label={c.cancel} onClick={() => setSelected(null)} />}
        {!finished && <Button variant="primary" size="lg" width="100%" label={c.check} onClick={() => { if (isCorrectOrder(current.order)) { update({ completed: true }); setFinished(true); setSelected(null); setFeedback(''); focusHeading(); } else setFeedback(c.retry); }} />}
        <Text role="status" aria-live="polite">{feedback}</Text>
      {finished && <VStack gap={2}><Button variant="primary" size="lg" width="100%" label={c.replay} onClick={() => { update({ order: shuffledRanks(), stage: 'arrange' }); setFinished(false); setSelected(null); setMoved([]); setFeedback(''); focusHeading(); }} /><Button size="lg" width="100%" label={c.backGames} onClick={back} /></VStack>}
    </>}
    {storageFailed && <Text role="status" type="supporting" color="secondary">{c.unavailable}</Text>}
  </VStack>;
}
