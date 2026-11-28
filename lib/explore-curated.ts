import maps from '../content/explore/google-maps-directions.en.v2.json';
import translate from '../content/explore/google-translate-text.en.v2.json';
import type { GuideContent, ExploreRequest } from './explore';

export const curatedLessons = [
  { id: 'google-maps-directions', version: 2, language: 'en', reviewedOn: '2026-11-09', reviewDue: '2027-02-09', guide: maps as GuideContent },
  { id: 'google-translate-text', version: 2, language: 'en', reviewedOn: '2026-11-09', reviewDue: '2027-02-09', guide: translate as GuideContent },
] as const;

// Narrow routing, not an application-name catch-all. Ambiguous requests have no built-in match.
export function selectCuratedLesson(input: ExploreRequest, language: 'en' | 'my', now = new Date()) {
  if (language !== 'en') return null; // no reviewed Burmese edition yet
  const text = `${input.task} ${input.clarification}`.toLowerCase().replace(/[’]/g, "'");
  if (/\b(?:not|don't|do not|instead|without|website|browser|computer|desktop|offline|share|sharing|live location|camera|photo|image|document|voice|speech|conversation|history|delete|settings|permission|install|download|review business|avoid|tolls|wheelchair|accessibility|stopover|multiple stops|save a place|street view)\b/.test(text)) return null;
  const mapsTask = /\bgoogle\s+maps\b/.test(text);
  const translateTask = /\bgoogle\s+translate\b/.test(text);
  if (mapsTask === translateTask) return null;
  if (/\b(?:versus|vs|compare|apple maps|waze|booking|book|uber|grab|taxi)\b/.test(text)) return null;
  if (!/^(?:how\b|please\b|find\b|use\b|translate\b|plan\b|get\b|help\b|show\b|can you (?:help|show)\b|i(?:'ve| (?:already )?have)\b)/.test(input.task.trim().toLowerCase().replace(/[’]/g, "'"))) return null;
  const basic = input.task.toLowerCase().replace(/[’]/g, "'").replace(/\s*i(?:'ve| have) never used[^.?!]*[.?!]?/g, '').trim();
  const basicUse = /^(?:how (?:do|can) i )?(?:use|start using) google (?:maps|translate)(?: on my phone)?[?.!\s]*$/.test(basic);
  const meaningful = mapsTask
    ? /\b(?:directions?|routes?|find (?:(?:a|the) )?(?:nearby )?(?:place|library|destination))\b/.test(text) || basicUse
    : /\b(?:translate (?:some |a )?(?:short |written )?text|text translation)\b/.test(text) || basicUse;
  if (!meaningful) return null;
  const id = mapsTask ? 'google-maps-directions' : 'google-translate-text';
  // Only skip the opening checkpoint for an explicit already-open statement.
  const appOpen = /\b(?:i (?:already )?have|i've (?:already )?opened) google (?:maps|translate)(?: open)?\b/.test(text)
    && /\b(?:open|opened)\b/.test(text);
  // More specific in-app starting states need tailored instructions, not a guess.
  if (/\b(?:already|i am|i'm)\b/.test(text) && !appOpen && !/never used/.test(text)) return null;
  const definition = curatedLessons.find(lesson => lesson.id === id)!;
  const day = now.toISOString().slice(0, 10);
  if (definition.reviewedOn > day || definition.reviewDue < day) return null;
  const guide = structuredClone(definition.guide);
  if (appOpen) guide.steps = guide.steps.slice(1);
  return { guide, provenance: { id: definition.id, version: definition.version, startingPoint: appOpen ? 'app-open' as const : 'beginning' as const } };
}
