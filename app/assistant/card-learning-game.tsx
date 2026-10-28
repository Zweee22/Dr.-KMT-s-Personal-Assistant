"use client";
import { useEffect, useRef, useState } from 'react';
import { catalogCards, learningTopics, type CatalogCard } from '@/lib/learning-catalog';
import { gameCopy } from '@/lib/card-game-copy';
import { getLearnerCopy } from '@/lib/learner-copy';
import { gameSuits, newSuitProgress, shuffledRanks, swapCards, isCorrectOrder, readProgress, progressStorageKey, type GameProgress, type GameSuit } from '@/lib/card-game';
import CardImageViewer from './card-image-viewer';
import LearningExplorer from './learning-explorer';

export default function CardLearningGame({ language, learnerId, onHome, onPrepareQuestion }: {
  language?: string | null; learnerId?: string; onHome: () => void; onPrepareQuestion: (card: CatalogCard) => void;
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
  const focusHeading = () => requestAnimationFrame(() => { heading.current?.focus({ preventScroll: true }); heading.current?.closest(".learning-surface")?.scrollTo({ top: 0 }); });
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
  if (browser) return <LearningExplorer language={language} onPrepareQuestion={onPrepareQuestion} onExit={() => { setBrowser(false); focusHeading(); }} />;
  if (!suit) return <section className="learning-explorer card-game" aria-labelledby="explore-title">
    <button type="button" className="learning-back" onClick={onHome}>← {c.home}</button>
    <h2 id="explore-title" ref={heading} tabIndex={-1}>{c.games}</h2>
    {!ready ? <p role="status">{c.loading}</p> : <div className="learning-topic-list">{learningTopics.map((topic, i) => <button type="button" key={topic.suit} onClick={() => { setSuit(topic.suit); setFinished(false); setSelected(null); setFeedback(''); save({ version: 1, suits: { ...progress.suits, [topic.suit]: { ...(progress.suits[topic.suit] || newSuitProgress()), stage: 'explore' } } }); focusHeading(); }}>
      <span aria-hidden="true" className={i % 2 ? 'learning-red' : ''}>{topic.symbol}</span><span><strong>{c.topics[i]}</strong>{progress.suits[topic.suit]?.completed && <span>{c.completed}</span>}</span><span aria-hidden="true">→</span>
    </button>)}</div>}
    <button type="button" className="game-secondary" onClick={() => setBrowser(true)}>{c.browser}</button>
    <p className="learning-hint" role="status">{storageFailed ? c.unavailable : c.saved}</p>
  </section>;
  const topicIndex = gameSuits.indexOf(suit), topic = learningTopics[topicIndex];
  const cards = catalogCards.filter(card => card.suit === suit), card = cards[current.position];
  const preview = { id: card.id, name: `${card.identity} · ${card.name}`, url: card.url, width: card.width, height: card.height };
  return <section className="learning-explorer card-game" aria-labelledby="game-title">
    <button type="button" className="learning-back" onClick={() => { if (current.stage === 'arrange') { update({ stage: 'explore' }); setFinished(false); setSelected(null); setFeedback(''); focusHeading(); } else back(); }}>← {current.stage === 'arrange' ? c.explore : c.backGames}</button>
    <h2 id="game-title" ref={heading} tabIndex={-1}>{topic.symbol} {c.topics[topicIndex]}</h2>
    {current.stage === 'explore' && <p className="game-stage-label">{c.explore}</p>}
    {current.stage === 'explore' ? <>
      <div className="game-navigation"><button type="button" disabled={current.position === 0} onClick={() => move(-1)}>{c.previous}</button><p aria-live="polite">{c.card} {current.position + 1} {c.of} 13 · {card.identity}</p><button type="button" disabled={current.position === 12} onClick={() => move(1)}>{c.next}</button></div>
      <div className="game-playing-card" onTouchStart={event => { const t = event.touches[0]; touch.current = { x: t.clientX, y: t.clientY }; }} onTouchEnd={event => {
        const t = event.changedTouches[0], start = touch.current; touch.current = null;
        if (start && Math.abs(t.clientX - start.x) > 60 && Math.abs(t.clientX - start.x) > Math.abs(t.clientY - start.y) * 1.5) move(t.clientX < start.x ? 1 : -1);
      }}>
        <h3>{card.identity} · <span lang="en">{card.title}</span></h3>
        <button type="button" className="game-secondary" aria-pressed={current.flipped} onClick={() => update({ flipped: !current.flipped })}>{current.flipped ? c.artwork : c.flip}</button>
        {current.flipped ? <div className="game-printed"><h4>{labels.printed}</h4><p lang="en">{card.printed_content}</p><p className="learning-hint">{labels.printedLanguage}</p></div> : <CardImageViewer key={card.id} card={preview} language={language} />}
      </div>
      <button type="button" className="learning-primary" onClick={() => onPrepareQuestion(card)}>{labels.about}</button>
      <p className="learning-hint">{labels.cardHelp}</p>
      <div className="game-final-challenge"><p>{c.finalChallenge}</p><button type="button" className="learning-primary" onClick={() => { update({ stage: 'arrange', order: current.order.length === 13 && !isCorrectOrder(current.order) ? current.order : shuffledRanks() }); setFinished(false); setMoved([]); setSelected(null); setFeedback(''); focusHeading(); }}>{c.arrange}</button></div>
    </> : <>
      {finished && <div className="game-complete" role="status"><span className="game-celebration" aria-hidden="true">✦ ♠ ♥ ♣ ♦ ✦</span><h3>{c.success}</h3><p>{c.completion}</p><div className="game-next-level"><h4>{c.levels[topicIndex]}</h4><p>{c.coming}</p></div></div>}
      {!finished && <><h3 className="game-order-instruction">{c.order}</h3><p id="arrange-help"><em>{c.swap}</em></p></>}
        <div className={`game-arrangement${finished ? ' game-ordered' : ''}`} role={finished ? 'list' : 'group'} aria-describedby={finished ? undefined : 'arrange-help'} aria-label={c.order}>{current.order.map((rank, index) => {
          const item = cards.find(card => card.rank === rank)!;
          const face = <span key={rank} className={`game-card-face${moved.includes(index) && !finished ? ' game-card-swapped' : ''}`}><strong className={topic.suit === 'hearts' || topic.suit === 'diamonds' ? 'learning-red' : ''} aria-hidden="true">{rank}{topic.symbol}</strong>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.url} alt="" width={item.width} height={item.height} loading="lazy" />
          </span>;
          if (finished) return <div key={index} role="listitem" aria-label={item.name}>{face}</div>;
          return <button type="button" key={index} aria-pressed={selected === index} aria-label={`${c.position} ${index + 1}: ${item.name}${selected === index ? `, ${c.selected}` : ''}`} onClick={() => {
            if (selected === null) { setSelected(index); setFeedback(''); }
            else if (selected === index) setSelected(null);
            else { update({ order: swapCards(current.order, selected, index) }); setMoved([selected, index]); setSelected(null); setFeedback(c.swapped); }
          }} onKeyDown={event => {
            if (event.key === 'Escape') { setSelected(null); setFeedback(''); }
            const offset = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
            if (offset) { event.preventDefault(); const target = event.currentTarget.parentElement?.children[Math.max(0, Math.min(12, index + offset))] as HTMLButtonElement; target?.focus(); }
          }}>{face}
          </button>;
        })}</div>
        {!finished && selected !== null && <button type="button" className="game-secondary" onClick={() => setSelected(null)}>{c.cancel}</button>}
        {!finished && <button type="button" className="learning-primary" onClick={() => { if (isCorrectOrder(current.order)) { update({ completed: true }); setFinished(true); setSelected(null); setFeedback(''); focusHeading(); } else setFeedback(c.retry); }}>{c.check}</button>}
        <p role="status" aria-live="polite">{feedback}</p>
      {finished && <div className="game-completion-actions"><button type="button" className="learning-primary" onClick={() => { update({ order: shuffledRanks(), stage: 'arrange' }); setFinished(false); setSelected(null); setMoved([]); setFeedback(''); focusHeading(); }}>{c.replay}</button><button type="button" className="game-secondary" onClick={back}>{c.backGames}</button></div>}
    </>}
    {storageFailed && <p role="status" className="learning-hint">{c.unavailable}</p>}
  </section>;
}
