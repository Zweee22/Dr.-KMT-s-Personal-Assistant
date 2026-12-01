'use client';
import { correctSearch, nextSearches } from '@/lib/search-suggest';

/**
 * 6. No result: when Explore can't make a lesson for a request, fix an obvious typo for the
 * learner ("Did you mean…?"), suggest next searches, and offer a fresh search. No hooks.
 */
const COPY = {
  en: { didYouMean: 'Did you mean', tryThese: 'Or try one of these:', newSearch: 'New search' },
  my: { didYouMean: 'ဆိုလိုသည်မှာ', tryThese: 'သို့မဟုတ် ဤအရာများကို စမ်းကြည့်ပါ-', newSearch: 'အသစ် ရှာမယ်' },
};
export default function ExploreNoResults({ task, language, onSearch, onNewSearch }: { task: string; language: 'en' | 'my'; onSearch: (query: string) => void; onNewSearch: () => void }) {
  const t = COPY[language];
  const fix = correctSearch(task);
  return <div className="pt-stack">
    {fix && <p className="pt-row"><span>{t.didYouMean}</span><button type="button" className="pt-btn is-primary" onClick={() => onSearch(fix.query)}>{fix.label}</button><span>?</span></p>}
    <p className="pt-player-text">{t.tryThese}</p>
    <div className="pt-row" data-explore-suggestions>{nextSearches(fix).map(topic => <button key={topic.query} type="button" className="pt-btn is-soft" onClick={() => onSearch(topic.query)}>{topic.label}</button>)}</div>
    <button type="button" className="pt-btn is-ghost is-block" onClick={onNewSearch}>{t.newSearch}</button>
  </div>;
}
