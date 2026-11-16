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
  return <div className="explore-no-results">
    {fix && <p><span>{t.didYouMean} </span><button type="button" className="explore-primary" onClick={() => onSearch(fix.query)}>{fix.label}</button>?</p>}
    <p>{t.tryThese}</p>
    <div className="explore-suggestions">{nextSearches(fix).map(topic => <button type="button" key={topic.query} onClick={() => onSearch(topic.query)}>{topic.label}</button>)}</div>
    <button type="button" className="explore-secondary" onClick={onNewSearch}>{t.newSearch}</button>
  </div>;
}
