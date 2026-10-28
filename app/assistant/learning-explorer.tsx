"use client";
import { useRef, useState } from "react";
import { catalogCards, learningTopics, type CatalogCard } from "@/lib/learning-catalog";
import { getLearnerCopy } from "@/lib/learner-copy";
import CardImageViewer from "./card-image-viewer";
import { learningActivities } from "@/lib/learning-activities";

export default function LearningExplorer({ language, onPrepareQuestion, onExit }: { onExit?: () => void; language?: string | null; onPrepareQuestion: (card: CatalogCard) => void }) {
  const { labels } = getLearnerCopy(language);
  const [suit, setSuit] = useState("");
  const [rank, setRank] = useState("");
  const [topicSuit, setTopicSuit] = useState("");
  const [selected, setSelected] = useState<CatalogCard | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const focusHeading = () => requestAnimationFrame(() => title.current?.focus());
  const topic = learningTopics.find(item => item.suit === topicSuit);
  const openCard = (card: CatalogCard) => { setSelected(card); focusHeading(); };
  const selectedPreview = selected ? { id: selected.id, name: `${selected.identity} · ${selected.name}`, url: selected.url, width: selected.width, height: selected.height } : null;
  if (selected && selectedPreview) return <section data-card-detail className="learning-explorer" aria-labelledby="card-detail-title">
    <button type="button" className="learning-back" onClick={() => { setSelected(null); focusHeading(); }}>← {labels.backCards}</button>
    <p className="learning-eyebrow">{selected.identity} · {selected.name}</p>
    <h2 id="card-detail-title" ref={title} tabIndex={-1}>{selected.title}</h2>
    <button type="button" className="learning-primary" onClick={() => onPrepareQuestion(selected)}>{labels.about}</button>
    <p className="learning-hint">{labels.cardHelp}</p>
    <CardImageViewer card={selectedPreview} language={language} />
    <div className="learning-card-text"><h3>{labels.printed}</h3><p lang="en">{selected.printed_content}</p></div>
    <p className="learning-hint">{labels.printedLanguage}</p>
  </section>;

  return <section className="learning-explorer" data-learning-activity={learningActivities[0].id} aria-labelledby="explore-title">
    {!topic && onExit && <button type="button" className="learning-back" onClick={onExit}>← {labels.exploreGames}</button>}
    {topic && <button type="button" className="learning-back" onClick={() => { setTopicSuit(""); focusHeading(); }}>← {labels.backTopics}</button>}
    <h2 id="explore-title" ref={title} tabIndex={-1}>{topic ? `${topic.symbol} ${topic.topic}` : labels.topics}</h2>
    {!topic ? <>
      <p className="learning-hint">{labels.firstActivity}</p><p>{labels.browseHelp}</p>
      <details className="learning-physical"><summary>{labels.physical}</summary>
      <form onSubmit={event => { event.preventDefault(); const card = catalogCards.find(card => card.suit === suit && card.rank === rank); if (card) openCard(card); }}>
        <p>{labels.physicalHelp}</p>
        <label>{labels.suit}<select value={suit} required onChange={event => setSuit(event.target.value)}><option value="">{labels.chooseSuit}</option>{learningTopics.map(item => <option key={item.suit} value={item.suit}>{item.symbol} {item.name}</option>)}</select></label>
        <label>{labels.rank}<select value={rank} required onChange={event => setRank(event.target.value)}><option value="">{labels.chooseRank}</option>{["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"].map(rank => <option key={rank} value={rank}>{rank}</option>)}</select></label>
        <button type="submit" className="learning-primary" disabled={!suit || !rank}>{labels.find}</button>
      </form>
      </details>
      <div className="learning-topic-list">{learningTopics.map(item => <button type="button" key={item.suit} onClick={() => { setTopicSuit(item.suit); focusHeading(); }}><span aria-hidden="true" className={item.suit === "hearts" || item.suit === "diamonds" ? "learning-red" : ""}>{item.symbol}</span><span><strong>{item.topic}</strong><span>{item.name} · 13 cards</span><span>{item.description}</span></span><span aria-hidden="true">→</span></button>)}</div>

    </> : <><p>{labels.browseHelp}</p><div className="learning-card-list">{catalogCards.filter(card => card.suit === topic.suit).map(card => <button type="button" key={card.id} onClick={() => openCard(card)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={card.url} alt="" width={card.width} height={card.height} loading="lazy" />
      <span><span className="learning-card-identity">{card.identity} · {card.name}</span><strong>{card.title}</strong></span><span aria-hidden="true">→</span>
    </button>)}</div></>}
  </section>;
}
