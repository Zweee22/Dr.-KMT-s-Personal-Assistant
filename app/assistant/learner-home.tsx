"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { LearnerLabels } from "@/lib/learner-copy";
import { AskArt, CardsGlyph, ChevronRight, HeartGlyph, HouseGlyph, MessageGlyph, SunGlyph, TopicArt, topicFromTitle } from "@/app/ui/portal/line-art";

// The parent Home screen in the companion's learner scale (DESIGN.md, "same album, held closer"): one greeting,
// one Ask action, lesson prints to start straight away, then large rows to the other places.

type Glyph = React.ComponentType<{ className?: string }>;

/** The icon in its own rounded square (teal-tinted, or solid teal for the caregiver update). */
export function IconTile({ icon: Icon, tone = "grey" }: { icon: Glyph; tone?: "grey" | "teal" }) {
  return <span className={`pt-tile-icon${tone === "teal" ? " is-strong" : ""}`} aria-hidden="true"><Icon /></span>;
}

/** One large row on Home: icon, label with an optional count, a one-line description, and a chevron. */
export function Tile({ icon, label, description, onClick, badge, isWide = false, accessibleLabel, ...rest }: {
  icon: Glyph; label: string; description: string; onClick: () => void;
  /** e.g. "1 new" (Messages). */ badge?: string;
  /** Laptops: spans both columns (Messages). */ isWide?: boolean;
  accessibleLabel?: string;
  [data: `data-${string}`]: unknown;
}) {
  return (
    <button type="button" className={`pt-tile${isWide ? " is-wide" : ""}`} onClick={onClick} aria-label={accessibleLabel} {...rest}>
      <IconTile icon={icon} />
      <span className="pt-stack is-tight">
        <span className="pt-tile-title">{label}{badge && <span className="pt-count is-teal">{badge}</span>}</span>
        <span className="pt-meta">{description}</span>
      </span>
      <ChevronRight className="pt-tile-chevron" />
    </button>
  );
}

const noSubscription = () => () => {};
const hourNow = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}`; }; // stable within the hour

/** Greeting: the name large, the time of day and today's date on one quiet line. Set after load from the device clock. */
function HomeGreeting({ name, labels }: { name: string; labels: LearnerLabels }) {
  const stamp = useSyncExternalStore(noSubscription, hourNow, () => null);
  const [y, m, d, h] = stamp ? stamp.split("-").map(Number) : [0, 0, 0, 12];
  const partOfDay = h < 12 ? labels.goodMorning : h < 18 ? labels.goodAfternoon : labels.goodEvening;
  const date = stamp ? new Date(y, m, d).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) : "";
  return (
    <div className="pt-stack is-tight">
      <h1 className="pt-h1" id="learning-home-title" tabIndex={-1}>{labels.hello}, {name}!</h1>
      <p className="pt-lede">{labels.introduction}</p>
      {stamp && <p className="pt-meta pt-home-date" data-home-date><SunGlyph className="pt-inline" /> {partOfDay[0] + partOfDay.slice(1).toLowerCase()} · {date}</p>}
    </div>
  );
}

type FeaturedLesson = { id: string; title: string; task: string; steps?: number };
/** Explore's own suggested tasks (Maps, Grab, Wi-Fi): shown when there are no featured lessons to load, so the area is never empty. */
export type SuggestedTask = { id: string; title: string; task: string };

/**
 * The newest published Explore lessons (or Explore's suggested tasks) as album prints, so a parent can start one without
 * first opening Explore (owner, 2026-11-26). Placeholders while loading. Tapping one starts it (lib/explore-start.ts).
 */
function FeaturedLessons({ labels, suggestions, suggestionsTitle, onStart, onSeeAll }: { labels: LearnerLabels; suggestions: SuggestedTask[]; suggestionsTitle: string; onStart: (task: string) => void; onSeeAll: () => void }) {
  const [lessons, setLessons] = useState<FeaturedLesson[] | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch("/api/companion/explore/featured", { cache: "no-store", credentials: "same-origin", signal: controller.signal });
        const body = response.ok ? await response.json() : null;
        if (!controller.signal.aborted) setLessons(Array.isArray(body?.lessons) ? body.lessons.slice(0, 3) : []);
      } catch { if (!controller.signal.aborted) setLessons([]); }
    })();
    return () => controller.abort();
  }, []);
  if (lessons === null) return ( // loading: placeholders where the lesson prints will be
    <div className="pt-stack" role="status" aria-label={labels.loading} data-featured-loading>
      <div className="pt-grid"><div className="pt-skel is-print" /><div className="pt-skel is-print" /><div className="pt-skel is-print" /></div>
    </div>
  );
  const isFeatured = lessons.length > 0;
  const shown: FeaturedLesson[] = isFeatured ? lessons : suggestions;
  if (!shown.length) return null;
  return (
    <section className="pt-stack" aria-labelledby="featured-lessons-title" data-featured-lessons>
      <div className="pt-between">
        <h2 className="pt-h2" id="featured-lessons-title">{isFeatured ? labels.featured : suggestionsTitle}</h2>
        <button type="button" className="pt-btn is-ghost is-compact" onClick={onSeeAll} data-featured-see-all>{labels.seeAll}<ChevronRight /></button>
      </div>
      <div className="pt-grid is-prints">
        {shown.map(lesson => {
          const topic = topicFromTitle(lesson.title);
          return <button key={lesson.id} type="button" className="pt-card is-snapshot pt-print-button" aria-label={`${labels.startLesson}: ${lesson.title}`}
            onClick={() => onStart(lesson.task)} data-featured-lesson={lesson.id}>
            <span className="pt-pic" data-topic={topic}><TopicArt topic={topic} /></span>
            <span className="pt-h3">{lesson.title}</span>
            {lesson.steps !== undefined && <span className="pt-meta">{lesson.steps} {labels.stepsWord}</span>}
          </button>;
        })}
      </div>
    </section>
  );
}

/**
 * Lessons the caregiver shared with this person (public lessons they recommended and privately published courses):
 * the most personal thing on Home, so they come first. Hidden when there are none or they cannot load.
 */
function SharedFromCaregiver({ labels, onOpen }: { labels: LearnerLabels; onOpen: (id: string, title: string) => void }) {
  const [lessons, setLessons] = useState<{ id: string; title: string }[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/companion/explore/recommendations", { cache: "no-store", credentials: "same-origin", signal: controller.signal }).then(async response => {
      if (!response.ok) return;
      const data = await response.json();
      if (!controller.signal.aborted && Array.isArray(data.recommendations)) setLessons(data.recommendations.slice(0, 6));
    }).catch(() => { /* optional on Home; Explore still lists them */ });
    return () => controller.abort();
  }, []);
  if (!lessons.length) return null;
  return (
    <section className="pt-stack" aria-labelledby="shared-home-title" data-home-shared>
      <div className="pt-stack is-tight">
        <h2 className="pt-h2" id="shared-home-title">{labels.sharedTitle}</h2>
        <p className="pt-meta">{labels.sharedDetail}</p>
      </div>
      <div className="pt-grid is-prints">
        {lessons.map(lesson => {
          const topic = topicFromTitle(lesson.title);
          return <button key={lesson.id} type="button" className="pt-card is-snapshot pt-print-button" aria-label={`${labels.startLesson}: ${lesson.title}`}
            onClick={() => onOpen(lesson.id, lesson.title)} data-shared-lesson={lesson.id}>
            <span className="pt-pic" data-topic={topic}><TopicArt topic={topic} /></span>
            <span className="pt-tag"><HeartGlyph className="pt-inline" /> {labels.sharedTag}</span>
            <span className="pt-h3">{lesson.title}</span>
          </button>;
        })}
      </div>
    </section>
  );
}

/** The one hero action: ask the AI. Teal, with the speech-bubble drawing. */
function AskCard({ labels, onAsk }: { labels: LearnerLabels; onAsk: () => void }) {
  return (
    <section className="pt-ask" aria-labelledby="ask-title" data-home-ask-area>
      <AskArt />
      <div className="pt-stack">
        <div className="pt-stack is-tight">
          <h2 className="pt-h2" id="ask-title">{labels.ask}</h2>
          <p className="pt-text">{labels.askHow}</p>
        </div>
        <div className="pt-row"><button type="button" className="pt-btn is-light" onClick={onAsk} data-home-ask><MessageGlyph />{labels.askButton}</button></div>
      </div>
    </section>
  );
}

export default function LearnerHome({ name, labels, suggestions = [], suggestionsTitle = "", onAsk, onStartLesson, onStartShared, onExplore, onGames, onHealth, onHousehold, showExplore = true, showGames = true, messagesBanner = null }: {
  name: string; labels: LearnerLabels; showExplore?: boolean; showGames?: boolean; messagesBanner?: React.ReactNode;
  /** Explore's suggested tasks, shown when there are no featured lessons. */ suggestions?: SuggestedTask[]; suggestionsTitle?: string;
  onAsk: () => void; onStartLesson: (task: string) => void; onExplore: () => void;
  /** Opens a lesson the caregiver shared (by share id) in Explore. */ onStartShared?: (id: string, title: string) => void; onGames: () => void; onHealth: () => void; onHousehold: () => void;
}) {
  return (
    <section className="pt-stack is-loose pt-home" data-learning-home aria-labelledby="learning-home-title">
      <HomeGreeting name={name} labels={labels} />
      {messagesBanner}
      {showExplore && onStartShared && <SharedFromCaregiver labels={labels} onOpen={onStartShared} />}
      <AskCard labels={labels} onAsk={onAsk} />
      {showExplore && <FeaturedLessons labels={labels} suggestions={suggestions} suggestionsTitle={suggestionsTitle} onStart={onStartLesson} onSeeAll={onExplore} />}
      <section className="pt-stack" aria-labelledby="more-title" data-home-more>
        <h2 className="pt-h2" id="more-title">{labels.moreForYou}</h2>
        <div className="pt-tiles">
          {showGames && <Tile icon={CardsGlyph} label={labels.games} description={labels.exploreGamesDetail} onClick={onGames} />}
          <Tile icon={HeartGlyph} label={labels.healthInformation} description={labels.healthInformationDetail} onClick={onHealth} />
          <Tile icon={HouseGlyph} label={labels.homeInformation} description={labels.homeInformationDetail} onClick={onHousehold} />
        </div>
      </section>
      <p className="pt-meta pt-home-footer" data-home-footer>{labels.footer}</p>
    </section>
  );
}
