'use client';
import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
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
  return <VStack gap={4}>
    {fix && <HStack gap={2} vAlign="center" wrap="wrap"><Text>{t.didYouMean}</Text><Button variant="primary" size="lg" label={fix.label} onClick={() => onSearch(fix.query)} /><Text>?</Text></HStack>}
    <Text>{t.tryThese}</Text>
    <HStack gap={2} wrap="wrap" data-explore-suggestions>{nextSearches(fix).map(topic => <Button key={topic.query} size="lg" label={topic.label} onClick={() => onSearch(topic.query)} />)}</HStack>
    <Button size="lg" width="100%" label={t.newSearch} onClick={onNewSearch} />
  </VStack>;
}
