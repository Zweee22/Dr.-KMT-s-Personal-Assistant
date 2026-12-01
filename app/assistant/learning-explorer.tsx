"use client";
import { useRef, useState } from "react";
import { catalogCards, learningTopics, type CatalogCard } from "@/lib/learning-catalog";
import { getLearnerCopy } from "@/lib/learner-copy";
import CardImageViewer from "./card-image-viewer";
import CompanionBack from "./companion-back";
import { learningActivities } from "@/lib/learning-activities";
import { ChevronRight } from "@/app/ui/portal/line-art";

export default function LearningExplorer({ language, onPrepareQuestion, onExit, active = true }: { onExit?: () => void; language?: string | null; onPrepareQuestion: (card: CatalogCard) => void; /** False while another screen is showing (this one stays mounted); then it sets no back arrow. */ active?: boolean }) {
  const { labels } = getLearnerCopy(language);
  const [suit, setSuit] = useState("");
  const [rank, setRank] = useState("");
  const [topicSuit, setTopicSuit] = useState("");
  const [selected, setSelected] = useState<CatalogCard | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const focusHeading = () => requestAnimationFrame(() => { title.current?.ownerDocument.scrollingElement?.scrollTo({ top: 0 }); title.current?.focus({ preventScroll: true }); });
  const topic = learningTopics.find(item => item.suit === topicSuit);
  const openCard = (card: CatalogCard) => { setSelected(card); focusHeading(); };
  const selectedPreview = selected ? { id: selected.id, name: `${selected.identity} · ${selected.name}`, url: selected.url, width: selected.width, height: selected.height } : null;
  if (selected && selectedPreview) return <section className="pt-games" data-card-detail aria-labelledby="card-detail-title">
    {active && <CompanionBack title={selected.title} label={labels.backCards} onClick={() => { setSelected(null); focusHeading(); }} />}
    <p className="pt-label pt-game-stage">{selected.identity} · {selected.name}</p>
    <h2 id="card-detail-title" ref={title} tabIndex={-1} className="pt-sr">{selected.title}</h2>
    <button type="button" className="pt-btn is-primary is-block" onClick={() => onPrepareQuestion(selected)}>{labels.about}</button>
    <p className="pt-meta">{labels.cardHelp}</p>
    <div className="pt-game-card"><CardImageViewer card={selectedPreview} language={language} /></div>
    <div className="pt-game-card"><h3 className="pt-h3">{labels.printed}</h3><p lang="en" className="pt-player-text">{selected.printed_content}</p></div>
    <p className="pt-meta">{labels.printedLanguage}</p>
  </section>;

  return <section className="pt-games" data-learning-activity={learningActivities[0].id} aria-labelledby="explore-title">
    {active && !topic && onExit && <CompanionBack title={labels.topics} label={labels.exploreGames} onClick={onExit} />}
    {active && topic && <CompanionBack title={`${topic.symbol} ${topic.topic}`} label={labels.backTopics} onClick={() => { setTopicSuit(""); focusHeading(); }} />}
    <h2 id="explore-title" ref={title} tabIndex={-1} className="pt-sr">{topic ? `${topic.symbol} ${topic.topic}` : labels.topics}</h2>
    {!topic ? <>
      <div className="pt-stack is-tight"><p className="pt-lede">{labels.firstActivity}</p><p className="pt-player-text">{labels.browseHelp}</p></div>
      <details className="pt-game-lookup">
        <summary className="pt-tile-title">{labels.physical}</summary>
        <form className="pt-stack" noValidate onSubmit={event => { event.preventDefault(); const card = catalogCards.find(card => card.suit === suit && card.rank === rank); if (card) openCard(card); }}>
          <p className="pt-player-text">{labels.physicalHelp}</p>
          <div className="pt-game-lookup-fields">
            <div className="pt-field"><label className="pt-label" htmlFor="lookup-suit">{labels.suit}</label><select id="lookup-suit" className="pt-select" value={suit} onChange={event => setSuit(event.target.value)}><option value="">{labels.chooseSuit}</option>{learningTopics.map(item => <option key={item.suit} value={item.suit}>{`${item.symbol} ${item.name}`}</option>)}</select></div>
            <div className="pt-field"><label className="pt-label" htmlFor="lookup-rank">{labels.rank}</label><select id="lookup-rank" className="pt-select" value={rank} onChange={event => setRank(event.target.value)}><option value="">{labels.chooseRank}</option>{["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"].map(item => <option key={item} value={item}>{item}</option>)}</select></div>
          </div>
          <button type="submit" className="pt-btn is-primary is-block" disabled={!suit || !rank}>{labels.find}</button>
        </form>
      </details>
      <div className="pt-tiles" data-topic-list>{learningTopics.map(item => <button key={item.suit} type="button" className="pt-tile pt-game-topic" aria-label={item.topic} data-suit={item.suit} onClick={() => { setTopicSuit(item.suit); focusHeading(); }}>
        <span className="pt-tile-icon pt-suit" aria-hidden="true">{item.symbol}</span>
        <span className="pt-stack is-tight"><span className="pt-tile-title">{item.topic}</span><span className="pt-meta">{item.name} · 13 cards</span><span className="pt-meta">{item.description}</span></span>
        <ChevronRight className="pt-tile-chevron" />
      </button>)}</div>
    </> : <><p className="pt-player-text">{labels.browseHelp}</p><div className="pt-card-grid" data-card-list>{catalogCards.filter(card => card.suit === topic.suit).map(card => <button key={card.id} type="button" className="pt-card-pick" aria-label={`${card.identity} · ${card.name}: ${card.title}`} onClick={() => openCard(card)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={card.url} alt="" width={card.width} height={card.height} loading="lazy" />
      <span className="pt-meta">{card.identity} · {card.name}</span>
      <span className="pt-card-pick-title">{card.title}</span>
    </button>)}</div></>}
  </section>;
}
