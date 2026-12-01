"use client";
import { useEffect, useRef, useState } from 'react';
import { catalogCards, learningTopics, type CatalogCard } from '@/lib/learning-catalog';
import { gameCopy } from '@/lib/card-game-copy';
import { getLearnerCopy } from '@/lib/learner-copy';
import { gameSuits, newSuitProgress, shuffledRanks, swapCards, isCorrectOrder, readProgress, progressStorageKey, type GameProgress, type GameSuit } from '@/lib/card-game';
import CardImageViewer from './card-image-viewer';
import LearningExplorer from './learning-explorer';
import CompanionBack from './companion-back';
import { BookGlyph, CheckGlyph, ChevronRight } from '@/app/ui/portal/line-art';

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
  if (!suit) return <section className="pt-games" aria-labelledby="explore-title">
    <h2 className="pt-h1 pt-games-title" id="explore-title" ref={heading} tabIndex={-1}>{c.games}</h2>
    {!ready ? <p className="pt-meta" role="status">{c.loading}</p> : <div className="pt-tiles" data-game-topics>
      {learningTopics.map((topic, i) => <button key={topic.suit} type="button" className="pt-tile pt-game-topic" aria-label={c.topics[i]} data-suit={topic.suit} onClick={() => { setSuit(topic.suit); setFinished(false); setSelected(null); setFeedback(''); save({ version: 1, suits: { ...progress.suits, [topic.suit]: { ...(progress.suits[topic.suit] || newSuitProgress()), stage: 'explore' } } }); focusHeading(); }}>
        <span className="pt-tile-icon pt-suit" aria-hidden="true">{topic.symbol}</span>
        <span className="pt-stack is-tight"><span className="pt-tile-title">{c.topics[i]}</span>{progress.suits[topic.suit]?.completed && <span className="pt-tag is-done"><CheckGlyph className="pt-inline" /> {c.completed}</span>}</span>
        <ChevronRight className="pt-tile-chevron" />
      </button>)}
      <button type="button" className="pt-tile" aria-label={c.browser} onClick={() => setBrowser(true)}>
        <span className="pt-tile-icon is-strong" aria-hidden="true"><BookGlyph /></span>
        <span className="pt-tile-title">{c.browser}</span>
        <ChevronRight className="pt-tile-chevron" />
      </button>
    </div>}
    <p className="pt-meta" role="status">{storageFailed ? c.unavailable : c.saved}</p>
  </section>;
  const topicIndex = gameSuits.indexOf(suit), topic = learningTopics[topicIndex];
  const cards = catalogCards.filter(card => card.suit === suit), card = cards[current.position];
  const preview = { id: card.id, name: `${card.identity} · ${card.name}`, url: card.url, width: card.width, height: card.height };
  return <section className="pt-games" aria-labelledby="game-title" data-suit={suit}>
    {active && <CompanionBack title={`${topic.symbol} ${c.topics[topicIndex]}`} label={current.stage === 'arrange' ? c.explore : c.backGames} onClick={() => { if (current.stage === 'arrange') { update({ stage: 'explore' }); setFinished(false); setSelected(null); setFeedback(''); focusHeading(); } else back(); }} />}
    <h2 id="game-title" ref={heading} tabIndex={-1} className="pt-sr">{topic.symbol} {c.topics[topicIndex]}</h2>
    {current.stage === 'explore' ? <>
      <p className="pt-label pt-game-stage">{c.explore}</p>
      <div className="pt-game-pager">
        <button type="button" className="pt-btn is-ghost" disabled={current.position === 0} onClick={() => move(-1)}>{c.previous}</button>
        <p className="pt-game-count" aria-live="polite">{c.card} {current.position + 1} {c.of} 13 · {card.identity}</p>
        <button type="button" className="pt-btn is-ghost" disabled={current.position === 12} onClick={() => move(1)}>{c.next}</button>
      </div>
      <div className="pt-game-card" data-game-card onTouchStart={event => { const t = event.touches[0]; touch.current = { x: t.clientX, y: t.clientY }; }} onTouchEnd={event => {
        const t = event.changedTouches[0], start = touch.current; touch.current = null;
        if (start && Math.abs(t.clientX - start.x) > 60 && Math.abs(t.clientX - start.x) > Math.abs(t.clientY - start.y) * 1.5) move(t.clientX < start.x ? 1 : -1);
      }}>
        <h3 className="pt-h2">{card.identity} · <span lang="en">{card.title}</span></h3>
        <div className="pt-row"><button type="button" className="pt-btn is-soft" aria-pressed={current.flipped} onClick={() => update({ flipped: !current.flipped })}>{current.flipped ? c.artwork : c.flip}</button></div>
        {current.flipped ? <div className="pt-stack"><h4 className="pt-h3">{labels.printed}</h4><p lang="en" className="pt-player-text">{card.printed_content}</p><p className="pt-meta">{labels.printedLanguage}</p></div> : <CardImageViewer key={card.id} card={preview} language={language} />}
      </div>
      <button type="button" className="pt-btn is-primary is-block" onClick={() => onPrepareQuestion(card)}>{labels.about}</button>
      <p className="pt-meta">{labels.cardHelp}</p>
      <div className="pt-game-challenge"><p className="pt-player-text">{c.finalChallenge}</p><button type="button" className="pt-btn is-primary is-block" onClick={() => { update({ stage: 'arrange', order: current.order.length === 13 && !isCorrectOrder(current.order) ? current.order : shuffledRanks() }); setFinished(false); setMoved([]); setSelected(null); setFeedback(''); focusHeading(); }}>{c.arrange}</button></div>
    </> : <>
      {finished && <div className="pt-player-done" role="status"><p className="pt-h2">{c.success}</p><p className="pt-player-text">{c.completion}</p><h4 className="pt-h3">{c.levels[topicIndex]}</h4><p className="pt-meta">{c.coming}</p></div>}
      {!finished && <div className="pt-stack is-tight"><h3 className="pt-h2">{c.order}</h3><p id="arrange-help" className="pt-meta">{c.swap}</p></div>}
      <div className="pt-game-grid" data-game-arrangement role={finished ? 'list' : 'group'} aria-describedby={finished ? undefined : 'arrange-help'} aria-label={c.order}>{current.order.map((rank, index) => {
        const item = cards.find(card => card.rank === rank)!;
        const face = <span key={rank} className="pt-game-face">
          <strong aria-hidden="true">{rank}{topic.symbol}</strong>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={item.url} alt="" width={item.width} height={item.height} loading="lazy" />
        </span>;
        if (finished) return <div key={index} className="pt-game-slot"><div role="listitem" aria-label={item.name}>{face}</div></div>;
        return <div key={index} className={`pt-game-slot${selected === index ? ' is-selected' : moved.includes(index) ? ' is-moved' : ''}`}><button type="button" aria-pressed={selected === index} aria-label={`${c.position} ${index + 1}: ${item.name}${selected === index ? `, ${c.selected}` : ''}`} onClick={() => {
          if (selected === null) { setSelected(index); setFeedback(''); }
          else if (selected === index) setSelected(null);
          else { update({ order: swapCards(current.order, selected, index) }); setMoved([selected, index]); setSelected(null); setFeedback(c.swapped); }
        }} onKeyDown={event => {
          if (event.key === 'Escape') { setSelected(null); setFeedback(''); }
          const offset = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
          if (offset) { event.preventDefault(); const target = event.currentTarget.parentElement?.parentElement?.children[Math.max(0, Math.min(12, index + offset))]?.querySelector('button') as HTMLButtonElement | null | undefined; target?.focus(); }
        }}>{face}
        </button></div>;
      })}</div>
      {!finished && selected !== null && <button type="button" className="pt-btn is-ghost is-block" onClick={() => setSelected(null)}>{c.cancel}</button>}
      {!finished && <button type="button" className="pt-btn is-primary is-block" onClick={() => { if (isCorrectOrder(current.order)) { update({ completed: true }); setFinished(true); setSelected(null); setFeedback(''); focusHeading(); } else setFeedback(c.retry); }}>{c.check}</button>}
      <p className="pt-player-text" role="status" aria-live="polite">{feedback}</p>
      {finished && <div className="pt-stack"><button type="button" className="pt-btn is-primary is-block" onClick={() => { update({ order: shuffledRanks(), stage: 'arrange' }); setFinished(false); setSelected(null); setMoved([]); setFeedback(''); focusHeading(); }}>{c.replay}</button><button type="button" className="pt-btn is-ghost is-block" onClick={back}>{c.backGames}</button></div>}
    </>}
    {storageFailed && <p className="pt-meta" role="status">{c.unavailable}</p>}
  </section>;
}
